param([switch]$Online)
$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
$line=''
try {
 if ($Online) {
   Write-Host '使用比赛网关。问答会发送问题和在售菜单，请勿输入隐私信息。'
   $key=Read-Host '输入更换后的 SAIG 通用 Key，留空使用本地推荐' -AsSecureString
   if ($key -and $key.Length) {$line=[Net.NetworkCredential]::new('',$key).Password.Trim()}
   if($line -match '[^!-~]'){throw '密钥包含不支持的字符，请重新输入。'}
 }
 $runtime = if (Test-Path "$PSScriptRoot\node.exe") {"$PSScriptRoot\node.exe"} else {(Get-Command node.exe -ErrorAction Stop).Source}
 $line | & $runtime "$PSScriptRoot\server.cjs"
 exit $LASTEXITCODE
} finally {
 $line=$null
 if ($key) {$key.Dispose()}
}

