#!/usr/bin/env python3
"""Rebuild pages/page-XX.png from the source PDF.

Each PDF page is a single CMYK scan. This copies those pixels at native size
(no resampling) and converts CMYK -> sRGB with the ICC profile in the PDF.

Usage:  pip install pypdf pillow
        python tools/extract_pages.py source.pdf pages/
"""
import io, os, sys
from pypdf import PdfReader
from PIL import Image, ImageChops, ImageCms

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
    ImageCms.applyTransform(im, transform[1]).save(f"{out}/page-{n:02d}.png", optimize=True)
    print("page", n, im.size)
