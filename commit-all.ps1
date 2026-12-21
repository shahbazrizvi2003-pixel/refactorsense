cd c:\Users\sa182\Desktop\RefactorSense_Main

$files = git -c core.quotepath=off ls-files -m -d -o --exclude-standard | Sort-Object -Unique | Where-Object { 
    $_ -ne "git log --format=" -and $_ -ne "temp.patch" -and $_ -ne "test_output.txt" 
}

$total = $files.Count
Write-Host "Starting commit loop: $total files"

$count = 0
$failed = $false

foreach ($file in $files) {
    if ($failed) { break }
    
    $count++
    Write-Host "[$count/$total] $file"
    
    # Add the file
    git add -A -- "$file" 2>&1
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Failed to add: $file"
        $failed = $true
        break
    }
    
    # Determine type
    $status = git status --short -- "$file"
    
    if ($status -match "^ D ") {
        $type = "remove"
    } elseif ($file -match "HospitalAdmissionSystem\.java") {
        $type = "reconstruct"
    } elseif ($file -match "PatientDischarge\.py") {
        $type = "reconstruct"
    } elseif ($file -match "hospital-validation\.test\.ts") {
        $type = "restore"
    } elseif ($status -match "^\?\+ ") {
        $type = "add"
    } else {
        $type = "update"
    }
    
    # Commit
    git commit -m "WIP: $type $file" 2>&1
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Failed to commit: $file"
        $failed = $true
        break
    }
}

Write-Host "`n=== FINAL STATUS ==="
Write-Host "Commits completed: $count"
if ($failed) {
    Write-Error "Process stopped early due to failure"
    exit 1
} else {
    Write-Host "All commits successful"
    git status
    git log --oneline -10
}
