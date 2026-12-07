param([int]$Size = 512, [string]$Out = "icon-512.png")

Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
public static class ChronoIcon {
  public static GraphicsPath Rounded(float x, float y, float w, float h, float r) {
    GraphicsPath p = new GraphicsPath();
    float d = r * 2;
    p.AddArc(x, y, d, d, 180, 90);
    p.AddArc(x + w - d, y, d, d, 270, 90);
    p.AddArc(x + w - d, y + h - d, d, d, 0, 90);
    p.AddArc(x, y + h - d, d, d, 90, 90);
    p.CloseFigure();
    return p;
  }
}
"@

$bmp = New-Object System.Drawing.Bitmap($Size, $Size)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality

$s = $Size / 40.0

# Obsidian background
$bgBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 13, 16, 23))
$bgPath = [ChronoIcon]::Rounded(0, 0, $Size, $Size, 10 * $s)
$g.FillPath($bgBrush, $bgPath)

# Outer hairline grid frame
$framePen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(58, 244, 245, 248), (1.25 * $s))
$framePath = [ChronoIcon]::Rounded(7.5 * $s, 7.5 * $s, 25 * $s, 25 * $s, 4.5 * $s)
$g.DrawPath($framePen, $framePath)

# Center crosshairs
$g.DrawLine($framePen, 20 * $s, 7.5 * $s, 20 * $s, 32.5 * $s)
$g.DrawLine($framePen, 7.5 * $s, 20 * $s, 32.5 * $s, 20 * $s)

# Three architectural blocks
$b1 = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 244, 245, 248))
$b2 = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(88, 244, 245, 248))
$b3 = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(174, 244, 245, 248))
$g.FillPath($b1, [ChronoIcon]::Rounded(10.5 * $s, 10.5 * $s, 7 * $s, 7 * $s, 1.6 * $s))
$g.FillPath($b2, [ChronoIcon]::Rounded(10.5 * $s, 22.5 * $s, 7 * $s, 7 * $s, 1.6 * $s))
$g.FillPath($b3, [ChronoIcon]::Rounded(22.5 * $s, 22.5 * $s, 7 * $s, 7 * $s, 1.6 * $s))

# Signal Vermilion focal dot
$dotBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 255, 68, 34))
$r = 3.8 * $s
$g.FillEllipse($dotBrush, (26 * $s - $r), (14 * $s - $r), $r * 2, $r * 2)

$resolvedOut = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Out)
$bmp.Save($resolvedOut, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $bmp.Dispose()
Write-Host "saved $resolvedOut ($Size x $Size)"
