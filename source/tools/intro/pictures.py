"""Builds src/intro/pictures.js from a folder of downloaded photographs.
Usage: python3 -I pictures.py <folder with id.jpg files> <pictures.js>   (needs Pillow; sources are listed in src/intro/README.md)"""
import base64, io, json, os, sys
from PIL import Image

# id: longest side in pixels
SIZES = {'wielun_air': 1280, 'pilecki': 800, 'pilecki_camp': 1375, 'gate': 1280, 'mokra': 1711}
CREDITS = [
    'Planes, cavalry, tanks and ruins in Poland: “The Nazis Strike”, US Army, 1943 (National Archives), public domain. It uses German wartime footage.',
    'Nuremberg and New York, 1945: “The War Ends in Europe”, United News, US Office of War Information, 1945 (National Archives), public domain',
    'Wieluń after the bombing, 1 September 1939: unknown author, public domain',
    'Witold Pilecki before the war and in Auschwitz: unknown authors, public domain',
    'Gatehouse of Auschwitz-Birkenau, 1945: Stanisław Mucha, public domain',
    'Monument at Mokra: public domain',
    'All footage and photographs from Wikimedia Commons, cropped to fit the screen.',
]

folder, out = sys.argv[1:3]
pictures = {}
for name, size in SIZES.items():
    path = os.path.join(folder, name + '.jpg')
    if not os.path.exists(path):
        print('missing', name); continue
    image = Image.open(path).convert('RGB')
    image.thumbnail((size, size), Image.LANCZOS)
    data = io.BytesIO()
    image.save(data, 'JPEG', quality=78, progressive=True)
    pictures[name] = 'data:image/jpeg;base64,' + base64.b64encode(data.getvalue()).decode()
    print(name, image.size, len(data.getvalue()) // 1024, 'KB')
with open(out, 'w') as f:
    f.write('// Photographs for the film. Built by tools/intro/pictures.py; sources and licences are in README.md.\n')
    f.write('export const CREDITS = ' + json.dumps(CREDITS, ensure_ascii=False, indent=2) + ';\n')
    f.write('export const PICTURES = ' + json.dumps(pictures, indent=2) + ';\n')
