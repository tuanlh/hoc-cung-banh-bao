<#
 Dong bo repo -> C:\bb (ban sao build duong dan ngan). T143.
 KHONG dung toi node_modules / android cua C:\bb.
 Bam assets: neu doi so voi lan truoc thi xoa cache gradle
 (generated\res, outputs, intermediates\{merged_res,packaged_res,res}) - xem CLAUDE.md cua repo.
 Dung: powershell -File tools/qa/sync-bb.ps1 [-Repo <path>] [-Bb C:\bb] [-DryRun]
#>
param(
  [string]$Repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path,
  [string]$Bb = 'C:\bb',
  [switch]$DryRun,
  # stub (mac dinh): khong chep video full cua teacher-call (e2e giu tran build 7 phut); full: chep du
  [string]$TeacherCallAssets = $(if ($env:TEACHER_CALL_ASSETS) { $env:TEACHER_CALL_ASSETS } else { 'stub' })
)
$ErrorActionPreference = 'Stop'
if (-not (Test-Path $Bb)) { throw "Khong thay $Bb" }
$dirs = 'src','content','assets','modules','plugins'
$files = 'app.config.ts','package.json','package-lock.json','index.ts','tsconfig.json'
$rc = @('/MIR','/NFL','/NDL','/NJH','/NJS','/NP','/R:1','/W:1')
if ($DryRun) { $rc += '/L' }

$tcDir = Join-Path $Repo 'assets\video\teacher-call'
foreach ($d in $dirs) {
  $s = Join-Path $Repo $d
  if (-not (Test-Path $s)) { continue }
  $xd = @()
  $stubOnly = ($d -eq 'assets' -and $TeacherCallAssets -ne 'full')
  if ($stubOnly) { $xd = @('/XD', $tcDir) }   # robocopy khong nhan wildcard kem duong dan: bo ca thu muc roi chep rieng stub + posters
  robocopy $s (Join-Path $Bb $d) @rc @xd | Out-Null
  if ($LASTEXITCODE -ge 8) { throw "robocopy $d loi ($LASTEXITCODE)" }
  Write-Host "sync $d (rc=$LASTEXITCODE)"
  if ($stubOnly) {
    foreach ($sub in 'stub','posters') {
      $ss = Join-Path $tcDir $sub
      if (-not (Test-Path $ss)) { continue }
      robocopy $ss (Join-Path $Bb ('assets\video\teacher-call\' + $sub)) @rc | Out-Null
      if ($LASTEXITCODE -ge 8) { throw "robocopy teacher-call/$sub loi ($LASTEXITCODE)" }
    }
  }
}
# stub: don video full con sot o C:\bb tu lan sync truoc (khong dua vao bundle, nhung tranh nham)
if ($TeacherCallAssets -ne 'full' -and -not $DryRun) {
  Get-ChildItem (Join-Path $Bb 'assets\video\teacher-call') -Filter *.mp4 -File -ErrorAction SilentlyContinue | Remove-Item -Force
}
Write-Host "teacher-call assets: $TeacherCallAssets"
foreach ($f in $files) {
  $s = Join-Path $Repo $f
  if (-not (Test-Path $s)) { continue }
  if (-not $DryRun) { Copy-Item $s (Join-Path $Bb $f) -Force }
  Write-Host "copy $f"
}

# Bam assets (duong dan tuong doi + noi dung)
$assets = Join-Path $Repo 'assets'
$sb = New-Object System.Text.StringBuilder
Get-ChildItem $assets -Recurse -File | Where-Object {
  $TeacherCallAssets -eq 'full' -or -not ($_.DirectoryName -eq (Join-Path $assets 'video\teacher-call') -and $_.Extension -eq '.mp4')
} | Sort-Object FullName | ForEach-Object {
  $rel = $_.FullName.Substring($assets.Length)
  $h = (Get-FileHash $_.FullName -Algorithm SHA1).Hash
  [void]$sb.AppendLine("$rel $h")
}
$sha = [System.Security.Cryptography.SHA1]::Create()
$hash = -join ($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($sb.ToString())) | ForEach-Object { $_.ToString('x2') })
$stamp = Join-Path $Bb '.qa-assets.hash'
$old = ''
if (Test-Path $stamp) { $old = (Get-Content $stamp -Raw).Trim() }
if ($hash -ne $old) {
  Write-Host "assets doi ($old -> $hash): xoa cache gradle"
  $b = Join-Path $Bb 'android\app\build'
  $targets = @('generated\res','outputs','intermediates\merged_res','intermediates\packaged_res','intermediates\res')
  foreach ($t in $targets) {
    $p = Join-Path $b $t
    if (Test-Path $p) {
      if ($DryRun) { Write-Host "  (dry) xoa $p" } else { Remove-Item $p -Recurse -Force }
    }
  }
  if (-not $DryRun) { Set-Content $stamp $hash }
} else { Write-Host "assets khong doi ($hash)" }
Write-Output "ASSETS_HASH=$hash"
