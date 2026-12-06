# FareTarget Windows Task Scheduler Installer (No n8n required)
# Registers two daily scheduled tasks on Windows:
#   1) 10:30 AM - Daily Cheap Flight Deal Alert (daily_deal)
#   2) 18:30 PM - Split-Ticket vs Bundled Hack / Airport Compare (split_hack)
#
# Run in PowerShell:
#   powershell -ExecutionPolicy Bypass -File .\scripts\register-windows-fb-scheduler.ps1

$ErrorActionPreference = "Stop"
$ProjectDir = Split-Path -Parent $PSScriptRoot
$NodePath = (Get-Command node -ErrorAction Stop).Source
$ScriptPath = Join-Path $ProjectDir "scripts\run-fb-automation.mjs"

Write-Host "Project Directory: $ProjectDir" -ForegroundColor Cyan
Write-Host "Node Executable : $NodePath" -ForegroundColor Cyan

$ActionMorning = New-ScheduledTaskAction `
  -Execute $NodePath `
  -Argument "`"$ScriptPath`" --base-url https://faretarget.com --daily-deal --pillar daily_deal --publish" `
  -WorkingDirectory $ProjectDir

$TriggerMorning = New-ScheduledTaskTrigger -Daily -At "10:30AM"

Register-ScheduledTask `
  -TaskName "FareTarget-FB-Morning-Deal" `
  -Action $ActionMorning `
  -Trigger $TriggerMorning `
  -Description "FareTarget 10:30 AM Daily Cheap Flight Deal to Facebook Page" `
  -Force | Out-Null

$ActionEvening = New-ScheduledTaskAction `
  -Execute $NodePath `
  -Argument "`"$ScriptPath`" --base-url https://faretarget.com --daily-deal --pillar split_hack --publish" `
  -WorkingDirectory $ProjectDir

$TriggerEvening = New-ScheduledTaskTrigger -Daily -At "6:30PM"

Register-ScheduledTask `
  -TaskName "FareTarget-FB-Evening-Hack" `
  -Action $ActionEvening `
  -Trigger $TriggerEvening `
  -Description "FareTarget 18:30 PM Split-Ticket Hack / Multi-Airport Radar to Facebook Page" `
  -Force | Out-Null

Write-Host "✅ Registered Windows Scheduled Tasks:" -ForegroundColor Green
Write-Host "   1. FareTarget-FB-Morning-Deal (Every day at 10:30)"
Write-Host "   2. FareTarget-FB-Evening-Hack (Every day at 18:30)"
