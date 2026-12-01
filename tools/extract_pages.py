#!/usr/bin/env python3
"""Rebuild pages/page-XX.jpg from the source PDF.

Each PDF page is a single CMYK scan. This copies those pixels at native size
(no resampling, only trimmed to the visible page), converts CMYK -> sRGB with the ICC profile
in the PDF, and saves high-quality JPEG (quality 95, full colour resolution).

Usage:  pip install pypdf pillow
        python tools/extract_pages.py source.pdf pages/
"""
import io, os, sys
from pypdf import PdfReader
from PIL import Image, ImageChops, ImageCms



def crop_to_page(im, page):
    """Keep only the part of the scan that the PDF actually shows (the two covers
    are double-width spreads). Normal pages are left untouched."""
    media, crop = page.mediabox, page.cropbox
    sx, sy = im.width / float(media.width), im.height / float(media.height)
    box = (round(float(crop.left) * sx), round((float(media.top) - float(crop.top)) * sy),
           round(float(crop.right) * sx), round((float(media.top) - float(crop.bottom)) * sy))
    if im.width - (box[2] - box[0]) <= 2 and im.height - (box[3] - box[1]) <= 2:
        return im
    return im.crop(box)


src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
transform = None
for n, page in enumerate(PdfReader(src).pages, 1):
    xobj = next(iter(page["/Resources"]["/XObject"].values())).get_object()
    profile = xobj["/ColorSpace"][1].get_object().get_data()
    im = ImageChops.invert(Image.open(io.BytesIO(xobj._data)))  # Adobe CMYK is stored inverted
    if transform is None or transform[0] != profile:
        transform = (profile, ImageCms.buildTransform(
            ImageCms.ImageCmsProfile(io.BytesIO(profile)), ImageCms.createProfile("sRGB"),
            "CMYK", "RGB", renderingIntent=1, flags=ImageCms.Flags.BLACKPOINTCOMPENSATION))
    im = ImageCms.applyTransform(im, transform[1])
    im = crop_to_page(im, page)
    im.save(f"{out}/page-{n:02d}.jpg", quality=95, subsampling=0, optimize=True)
    print("page", n, im.size)
