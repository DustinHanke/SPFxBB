#Requires -Version 7.2
#Requires -Modules PnP.PowerShell
[CmdletBinding(SupportsShouldProcess)]
param([Parameter(Mandatory)][uri]$SiteUrl,[Parameter(Mandatory)][guid]$ClientId,[switch]$Ensure)
$ErrorActionPreference = 'Stop'
$matrix = Get-Content "$PSScriptRoot/../src/webparts/board/schema-matrix.json" -Raw | ConvertFrom-Json -AsHashtable
Connect-PnPOnline -Url $SiteUrl.AbsoluteUri -ClientId $ClientId -Interactive
$stores = Get-PnPList -Includes BaseTemplate,ReadSecurity,WriteSecurity,EnableVersioning,EnableAttachments
$marker = (Get-PnPWeb -Includes AllProperties).AllProperties.FieldValues["BBSchemaVersion"]
$complete = $true
if (!$Ensure) { Write-Output 'Using additive Ensure mode (default).' }
foreach ($spec in $matrix.lists) {
    $name = $spec.name
    $list = $stores | Where-Object Title -eq $name
    $fresh = !$list
    $library = $spec.template -eq 101
    if ($fresh) {
        $template = if ($library) { 'DocumentLibrary' } else { 'GenericList' }
        $url = if ($library) { $name } else { "Lists/$name" }
        Write-Output "Create $name ($template)"
        if ($PSCmdlet.ShouldProcess($name, "Create $template")) {
            New-PnPList -Title $name -Template $template -Url $url | Out-Null
            $list = Get-PnPList -Identity $name
        } elseif (!$WhatIfPreference) { $complete = $false; continue }
    } elseif ($list.BaseTemplate -ne $spec.template) {
        Write-Warning "$name has an incompatible template. Skipping."
        $complete = $false
        continue
    } else { Write-Output "Keep $name" }
    if ($library) {
        # Library permissions are inspected by the role checks, separately from list item security.
        if ($list -and $spec.recommendVersioning) {
            $libraryInfo = Get-PnPList -Identity $name -Includes EnableVersioning
            if (!$libraryInfo.EnableVersioning) { Write-Warning "$name file versioning is disabled. Review library settings." }
        }
        continue
    }
    $columns = @{} + $spec.fields
    if ($spec.request) { $columns[$matrix.requestField] = $matrix.requestType }
    $fields = if ($list) { Get-PnPField -List $name -Includes Indexed,Required,EnforceUniqueValues,TypeAsString } else { @() }
    foreach ($column in $columns.Keys) {
        $field = $fields | Where-Object InternalName -eq $column
        $request = $column -eq $matrix.requestField
        $indexed = $request -or $column -eq $matrix.index
        $target = "$name.$column"
        if ($field) {
            if ($field.TypeAsString -ne $columns[$column] -or ($indexed -and !$field.Indexed) -or
                ($request -and !$field.EnforceUniqueValues) -or (!$request -and !$field.Required)) {
                Write-Warning "$target differs from the schema. Review manually."
                $complete = $false
            }
            continue
        }
        if ($column -eq 'Title') {
            if (!$fresh) { Write-Warning "$target missing"; $complete = $false }
            continue
        }
        if ($request -and !$fresh) {
            Write-Warning "Keep legacy $name without duplicate protection"
            $complete = $false
            continue
        }
        $required = $fresh -and !$request
        Write-Output "Add $target required=$required indexed=$indexed unique=$request"
        if (!$fresh) { $complete = $false; Write-Warning "Review optional $target and populate before requiring." }
        if ($PSCmdlet.ShouldProcess($target,'Add and configure field')) {
            Add-PnPField -List $name -InternalName $column -DisplayName $column -Type $columns[$column] | Out-Null
            $settings = @{}
            if ($required) { $settings.Required = $true }
            if ($indexed) { $settings.Indexed = $true }
            if ($column -eq 'BBText') { $settings.RichText = $false }
            if ($settings.Count) { Set-PnPField -List $name -Identity $column -Values $settings | Out-Null }
            if ($request) {
                $verified = Get-PnPField -List $name -Identity $column -Includes Indexed,TypeAsString
                if (!$verified.Indexed -or $verified.TypeAsString -ne $matrix.requestType) {
                    throw "$target index or type could not be verified. Inspect the new list before enabling uniqueness."
                }
                Set-PnPField -List $name -Identity $column -Values @{EnforceUniqueValues=$true} | Out-Null
                $verified = Get-PnPField -List $name -Identity $column -Includes Indexed,EnforceUniqueValues
                if (!$verified.Indexed -or !$verified.EnforceUniqueValues) { throw "$target uniqueness verification failed." }
            }
        } elseif (!$WhatIfPreference) { $complete = $false }
    }
    if ($fresh) {
        if ($PSCmdlet.ShouldProcess($name,"Enable versioning, disable attachments, set read=$($spec.read) write=$($spec.write)")) {
            Set-PnPList -Identity $name -EnableVersioning $true -EnableAttachments $false | Out-Null
            $list = Get-PnPList -Identity $name
            $list.ReadSecurity = $spec.read
            $list.WriteSecurity = $spec.write
            $list.Update()
            Invoke-PnPQuery
        } elseif (!$WhatIfPreference) { $complete = $false }
    } elseif (!$list.EnableVersioning -or $list.EnableAttachments -or $list.ReadSecurity -ne $spec.read -or $list.WriteSecurity -ne $spec.write) {
        Write-Warning "Review $name versioning, attachments and item permissions before sharing."
        $complete = $false
    }
}
if ($complete -and !$marker -and $PSCmdlet.ShouldProcess($SiteUrl,"Record BBSchemaVersion $($matrix.version)")) {
    try { Set-PnPPropertyBagValue -Key BBSchemaVersion -Value $matrix.version }
    catch { Write-Warning "Version marker unavailable. Keep tenant policies unchanged and verify fields in diagnostics." }
}
Write-Warning 'Verify inheritance and complete SETUP.md before sharing. No access grants changed.'
