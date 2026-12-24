# Run in a dedicated, owner-only test web. Configure permissions before adding users.
#Requires -Modules PnP.PowerShell
[CmdletBinding()]
param([Parameter(Mandatory)][uri]$SiteUrl,[Parameter(Mandatory)][guid]$ClientId)
$ErrorActionPreference = 'Stop'
Connect-PnPOnline -Url $SiteUrl.AbsoluteUri -ClientId $ClientId -Interactive
foreach ($name in 'BBForums','BBTopics','BBPosts','BBReactions','BBControls','BBReports') {
    $list = Get-PnPList | Where-Object Title -eq $name
    if (!$list) {
        New-PnPList -Title $name -Template GenericList -Url "Lists/$name" | Out-Null
        $list = Get-PnPList -Identity $name
    }
    if ($list.BaseTemplate -ne 100) { throw "Unexpected template on $name" }
    $columns = @{BBText='Note'}
    if ($name -eq 'BBForums') { $columns.BBCategory = 'Text' }
    else { $columns.BBParentId = 'Number' }
    foreach ($column in $columns.Keys) {
        $field = Get-PnPField -List $name | Where-Object InternalName -eq $column
        if (!$field) {
            $field = Add-PnPField -List $name -InternalName $column -DisplayName $column -Type $columns[$column] -AddToDefaultView
        }
        if ($field.TypeAsString -ne $columns[$column]) { throw "Unexpected type on $name.$column" }
        $settings = @{Required=$true}
        if ($column -eq 'BBParentId') { $settings.Indexed = $true }
        if ($column -eq 'BBText') { $settings.RichText = $false }
        Set-PnPField -List $name -Identity $column -Values $settings | Out-Null
    }
    Set-PnPList -Identity $name -EnableVersioning $true -EnableAttachments $false | Out-Null
    if ($name -in 'BBTopics','BBPosts','BBReactions') {
        $list = Get-PnPList -Identity $name
        $list.WriteSecurity = 2
        $list.ReadSecurity = 1
        $list.Update()
        Invoke-PnPQuery
    }
}
Write-Warning 'Permissions are inherited. Complete the access checklist in SETUP.md before sharing.'
$reports = Get-PnPList -Identity 'BBReports'
$reports.ReadSecurity = 2
$reports.WriteSecurity = 2
$reports.Update()
Invoke-PnPQuery
$files = Get-PnPList | Where-Object Title -eq 'BBFiles'
if (!$files) {
    New-PnPList -Title 'BBFiles' -Template DocumentLibrary -Url 'BBFiles' | Out-Null
} elseif ($files.BaseTemplate -ne 101) {
    throw 'BBFiles must be a document library'
}
