$ErrorActionPreference = 'Stop'
$secondSparkRoot = Split-Path -Parent $PSScriptRoot
$secondSparkDocx = Join-Path $secondSparkRoot 'output\submission\SecondSpark Project Report.docx'
$secondSparkPdf = Join-Path $secondSparkRoot 'output\submission\SecondSpark Project Report.pdf'
$secondSparkWord = $null
$secondSparkDocument = $null
try {
    $secondSparkWord = New-Object -ComObject Word.Application
    $secondSparkWord.Visible = $false
    $secondSparkWord.DisplayAlerts = 0
    $secondSparkWord.AutomationSecurity = 3
    $secondSparkDocument = $secondSparkWord.Documents.Open($secondSparkDocx, $false, $false)
    $secondSparkDocument.Fields.Update() | Out-Null
    if ($secondSparkDocument.TablesOfContents.Count -gt 0) { $secondSparkDocument.TablesOfContents.Item(1).Update() }
    $secondSparkDocument.Repaginate()
    if ($secondSparkDocument.TablesOfContents.Count -gt 0) { $secondSparkDocument.TablesOfContents.Item(1).UpdatePageNumbers() }
    $secondSparkDocument.Save()
    $secondSparkDocument.ExportAsFixedFormat($secondSparkPdf, 17)
    Write-Output ('Report pages: ' + $secondSparkDocument.ComputeStatistics(2))
} finally {
    if ($null -ne $secondSparkDocument) { $secondSparkDocument.Close(0) }
    if ($null -ne $secondSparkWord) { $secondSparkWord.Quit(0) }
}
