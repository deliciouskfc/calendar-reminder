param([int]$Size = 512, [string]$Out = "icon-512.png")

Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
public static class WarmIcon {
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

# Warm sunset apricot-terracotta gradient squircle
$p1 = New-Object System.Drawing.PointF([float](4 * $s), [float](2 * $s))
$p2 = New-Object System.Drawing.PointF([float](36 * $s), [float](38 * $s))
$c1 = [System.Drawing.Color]::FromArgb(255, 240, 139, 103)
$c2 = [System.Drawing.Color]::FromArgb(255, 217, 95, 67)
$bgBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($p1, $p2, $c1, $c2)
$g.FillPath($bgBrush, [WarmIcon]::Rounded(0, 0, $Size, $Size, 12 * $s))

# Rounded cream calendar card
$cardBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 255, 253, 249))
$g.FillPath($cardBrush, [WarmIcon]::Rounded(8 * $s, 10 * $s, 24 * $s, 22 * $s, 6 * $s))

# Two warm calendar binder pins
$pinPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 255, 253, 249), (2.4 * $s))
$pinPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
$pinPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
$g.DrawLine($pinPen, 14 * $s, 7.5 * $s, 14 * $s, 12 * $s)
$g.DrawLine($pinPen, 26 * $s, 7.5 * $s, 26 * $s, 12 * $s)

# Soft horizontal divider
$divPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 244, 223, 212), (1.5 * $s))
$g.DrawLine($divPen, 8 * $s, 16.5 * $s, 32 * $s, 16.5 * $s)

# Warm dot grid inside calendar card
$dotSoft = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 232, 201, 184))
$dotCoral = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 224, 106, 75))
$dotHoney = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 242, 184, 102))

function DrawDot($brush, $cx, $cy, $rad) {
  $g.FillEllipse($brush, ($cx - $rad) * $s, ($cy - $rad) * $s, ($rad * 2) * $s, ($rad * 2) * $s)
}
DrawDot $dotSoft 15 22 2.2
DrawDot $dotSoft 20 22 2.2
DrawDot $dotCoral 25 22 2.6
DrawDot $dotSoft 15 27 2.2
DrawDot $dotHoney 20 27 2.2

$resolvedOut = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Out)
$bmp.Save($resolvedOut, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $bmp.Dispose()
Write-Host "saved $resolvedOut ($Size x $Size)"
