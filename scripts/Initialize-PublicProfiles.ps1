#Requires -Version 7.2
#Requires -Modules PnP.PowerShell
[CmdletBinding(SupportsShouldProcess)]
param([Parameter(Mandatory)][uri]$SiteUrl,[Parameter(Mandatory)][guid]$ClientId)
$ErrorActionPreference='Stop'
Connect-PnPOnline -Url $SiteUrl.AbsoluteUri -ClientId $ClientId -Interactive
$name='BBProfiles'
$existing=Get-PnPList -Includes BaseTemplate,ReadSecurity,WriteSecurity,EnableVersioning | Where-Object Title -eq $name
if ($existing) {
    Write-Output 'BBProfiles exists. No settings changed. Verify public read, own-item write, versioning, Title uniqueness and BBText Note in the pilot before enabling sync.'
    return
}
if ($PSCmdlet.ShouldProcess($name,'Create optional public profile list with public reading and own-item editing')) {
    New-PnPList -Title $name -Template GenericList -Url "Lists/$name" | Out-Null
    # Configure the access boundary before creating any public profile.
    Set-PnPList -Identity $name -EnableVersioning $true -EnableAttachments $false | Out-Null
    $list=Get-PnPList -Identity $name
    $list.ReadSecurity=1
    $list.WriteSecurity=2
    $list.Update()
    Invoke-PnPQuery
    Set-PnPField -List $name -Identity Title -Values @{Indexed=$true} | Out-Null
    $title=Get-PnPField -List $name -Identity Title -Includes Indexed
    if (!$title.Indexed) { throw 'Title index not verified; do not enable public profiles.' }
    Set-PnPField -List $name -Identity Title -Values @{EnforceUniqueValues=$true} | Out-Null
    Add-PnPField -List $name -InternalName BBText -DisplayName BBText -Type Note | Out-Null
    Set-PnPField -List $name -Identity BBText -Values @{Required=$true;RichText=$false} | Out-Null
    $verified=Get-PnPList -Identity $name -Includes BaseTemplate,ReadSecurity,WriteSecurity,EnableVersioning
    $title=Get-PnPField -List $name -Identity Title -Includes Indexed,EnforceUniqueValues,TypeAsString
    if ($verified.BaseTemplate -ne 100 -or $verified.ReadSecurity -ne 1 -or $verified.WriteSecurity -ne 2 -or !$verified.EnableVersioning -or !$title.Indexed -or !$title.EnforceUniqueValues -or $title.TypeAsString -ne 'Text') {
        throw 'Public profile prerequisites not verified. Do not write profile data.'
    }
}
Write-Warning 'No access grants made. Verify separately with two test members, a reader and an owner. All authorized board readers may view public bios and interests. Verify members cannot modify other members' profiles. Do not store sensitive content.'
