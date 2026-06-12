# generate-icons.ps1
# Convierte icon.svg a los tamaños PNG requeridos por la extensión.
# Requiere ImageMagick (magick) o Inkscape instalado.

$scriptDir  = Split-Path -Parent $MyInvocation.MyCommand.Path
$iconsDir   = Join-Path $scriptDir "..\icons"
$svgSource  = Join-Path $iconsDir "icon.svg"

$sizes = @(16, 48, 128)

# Detectar herramienta disponible
$magick   = Get-Command "magick"   -ErrorAction SilentlyContinue
$inkscape = Get-Command "inkscape" -ErrorAction SilentlyContinue

if ($magick) {
    Write-Host "Usando ImageMagick..." -ForegroundColor Cyan
    foreach ($size in $sizes) {
        $out = Join-Path $iconsDir "icon${size}.png"
        & magick -background none $svgSource -resize "${size}x${size}" $out
        Write-Host "  Generado: icon${size}.png" -ForegroundColor Green
    }
} elseif ($inkscape) {
    Write-Host "Usando Inkscape..." -ForegroundColor Cyan
    foreach ($size in $sizes) {
        $out = Join-Path $iconsDir "icon${size}.png"
        & inkscape --export-type=png --export-width=$size --export-height=$size `
                   --export-filename=$out $svgSource 2>$null
        Write-Host "  Generado: icon${size}.png" -ForegroundColor Green
    }
} else {
    Write-Host @"
No se encontro ImageMagick ni Inkscape.

Opciones:
  1. Instala ImageMagick: https://imagemagick.org/script/download.php
     Luego ejecuta: magick -background none icons\icon.svg -resize 128x128 icons\icon128.png
     (repetir para 48 y 16)

  2. Abre icons\icon.svg en cualquier editor (GIMP, Paint.NET, Inkscape)
     y exporta como PNG en los tamaños 16, 48 y 128, guardando como:
       icons\icon16.png
       icons\icon48.png
       icons\icon128.png

  3. Alternativa rapida: puedes usar un convertidor online como svg2png.com
"@ -ForegroundColor Yellow
}
