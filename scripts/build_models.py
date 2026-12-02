#!/usr/bin/env python3
import argparse
import concurrent.futures
import json
import subprocess
import zipfile
from pathlib import Path

import numpy as np
import trimesh

ROOT = Path(__file__).resolve().parents[1]
SCAD = ROOT / "model" / "yangdoui.scad"
OUT = ROOT / "public" / "models"
PARTS = [
    ("base_plate", "Base plate", 1),
    ("meridian_ring", "Meridian ring", 2),
    ("mount_screw_1", "Printed M4 mounting screw A", 2),
    ("mount_screw_2", "Printed M4 mounting screw B", 2),
    ("protractor_plate", "Protractor plate", 3),
    ("rotating_ring", "Rotating ring and cross wires", 4),
    ("quadrant_ring", "Ninety-degree quadrant", 5),
    ("central_retainer", "Printed M4 central retainer", 5),
    ("latitude_slider", "Latitude slider", 6),
    ("angle_ruler", "Straight angle ruler", 7),
    ("curved_ruler_1", "Flexible arc ruler A", 8),
    ("curved_ruler_2", "Flexible arc ruler B", 8),
]
COLORS = {
    "base_plate": "#302e2a",
    "meridian_ring": "#b87333",
    "protractor_plate": "#d3a85e",
    "rotating_ring": "#b55c35",
    "quadrant_ring": "#e1bf79",
    "latitude_slider": "#eee0b5",
    "angle_ruler": "#d6673c",
    "curved_ruler_1": "#d7c295",
    "curved_ruler_2": "#9e7b50",
    "mount_screw_1": "#5c5b55",
    "mount_screw_2": "#5c5b55",
    "central_retainer": "#5c5b55",
}
EXPLODE = {
    "base_plate": [0, 0, 0],
    "meridian_ring": [0, 0, 18],
    "protractor_plate": [0, 12, 38],
    "rotating_ring": [0, 0, 60],
    "quadrant_ring": [0, 0, 82],
    "latitude_slider": [0, 0, 102],
    "angle_ruler": [0, 0, 122],
    "curved_ruler_1": [0, 0, 142],
    "curved_ruler_2": [0, 0, 162],
    "mount_screw_1": [0, 0, 32],
    "mount_screw_2": [0, 0, 32],
    "central_retainer": [0, 0, 112],
}


def export_print_mesh(mesh, variant, part, spare=""):
    printed = mesh.copy()
    if part in {"meridian_ring", "mount_screw_1", "mount_screw_2", "central_retainer"}:
        printed.apply_transform(trimesh.transformations.rotation_matrix(np.pi, [1, 0, 0]))
    center = (printed.bounds[0] + printed.bounds[1]) / 2
    printed.apply_translation([-center[0], -center[1], -printed.bounds[0, 2]])
    if not printed.is_watertight or not printed.is_winding_consistent:
        raise RuntimeError(f"Invalid print mesh: {variant}/{part}")
    material = "tpu" if part.startswith("curved_ruler") else "rigid"
    path = OUT / variant / "print" / material / spare / f"{part}.stl"
    path.parent.mkdir(parents=True, exist_ok=True)
    printed.export(path)
    return path


def build_one(job):
    variant, part = job
    destination = OUT / variant / "parts" / f"{part}.stl"
    destination.parent.mkdir(parents=True, exist_ok=True)
    command = [
        "openscad", "-o", str(destination),
        "-D", f'variant="{variant}"', "-D", f'part="{part}"', str(SCAD),
    ]
    result = subprocess.run(command, capture_output=True, text=True, check=True)
    mesh = trimesh.load_mesh(destination)
    bodies = mesh.split(only_watertight=False)
    removed_bodies = 0
    if len(bodies) > 1:
        largest = max(bodies, key=lambda body: abs(float(body.volume)))
        debris = [body for body in bodies if body is not largest]
        if any(abs(float(body.volume)) > 0.01 or len(body.faces) > 12 for body in debris):
            raise RuntimeError(f"Unexpected disconnected solids: {variant}/{part}")
        removed_bodies = len(debris)
        mesh = largest
    if not mesh.is_watertight or not mesh.is_winding_consistent:
        raise RuntimeError(f"Invalid mesh: {variant}/{part}")
    mesh.export(destination)
    print_path = export_print_mesh(mesh, variant, part)
    report = {
        "part": part,
        "watertight": bool(mesh.is_watertight),
        "winding_consistent": bool(mesh.is_winding_consistent),
        "vertices": len(mesh.vertices),
        "faces": len(mesh.faces),
        "volume_mm3": round(float(mesh.volume), 3),
        "bounds_mm": mesh.bounds.tolist(),
        "removed_micro_bodies": removed_bodies,
        "print_file": str(print_path.relative_to(OUT)),
        "openscad_log": result.stderr.strip().splitlines()[-1:],
    }
    return variant, part, destination, mesh, report


def main():
    parser = argparse.ArgumentParser(description="Build printable Yangdoui STL models")
    parser.add_argument("--jobs", type=int, default=3)
    args = parser.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    jobs = [(variant, part) for variant in ("original", "modern") for part, _, _ in PARTS]
    meshes = {variant: {} for variant in ("original", "modern")}
    reports = {variant: [] for variant in ("original", "modern")}
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.jobs) as pool:
        futures = [pool.submit(build_one, job) for job in jobs]
        for future in concurrent.futures.as_completed(futures):
            variant, part, path, mesh, report = future.result()
            meshes[variant][part] = mesh
            reports[variant].append(report)
            print(f"Built {variant}/{part}: {len(mesh.faces)} faces", flush=True)
    screw_parts = {"mount_screw_1", "mount_screw_2", "central_retainer"}
    for variant, items in meshes.items():
        rigid = [items[part] for part, _, _ in PARTS if not part.startswith("curved_ruler")]
        complete = trimesh.util.concatenate(rigid)
        complete.export(OUT / f"yangdoui_{variant}.stl")
        reports[variant].sort(key=lambda item: [p[0] for p in PARTS].index(item["part"]))
        for stale in (OUT / variant / "print").glob("*.stl"):
            stale.unlink()
        for spare, scale in (("spares_98_5", 0.985), ("spares_97", 0.97)):
            for part in screw_parts:
                reduced = items[part].copy()
                reduced.apply_transform(np.diag([scale, scale, 1.0, 1.0]))
                export_print_mesh(reduced, variant, part, spare)
    arc_meshes = []
    for index, y in ((1, -90), (2, 90)):
        arc = trimesh.load_mesh(OUT / "modern" / "print" / "tpu" / f"curved_ruler_{index}.stl")
        arc.apply_translation([0, y, 0])
        arc_meshes.append(arc)
    trimesh.util.concatenate(arc_meshes).export(OUT / "yangdoui_tpu_arc_rulers.stl")
    manifest = {
        "unit": "mm",
        "diameter": 240,
        "variants": {
            "original": {
                "label": "원전 눈금",
                "meridianScale": "각 사분원 0–90도 반복, 한자 도수",
                "protractorScale": "0–90–0도, 정현비례척",
            },
            "modern": {
                "label": "현대 각도",
                "meridianScale": "반시계 방향 연속 0–360°",
                "protractorScale": "0–180°, 동일한 정현비례척",
            },
        },
        "parts": [
            {
                "id": part,
                "name": name,
                "step": step,
                "color": COLORS[part],
                "explode": EXPLODE[part],
                "file": f"{variant}/parts/{part}.stl",
            }
            for variant in ("original",)
            for part, name, step in PARTS
        ],
    }
    manifest["tpu"] = "yangdoui_tpu_arc_rulers.stl"
    for variant in ("original", "modern"):
        manifest["variants"][variant]["complete"] = f"yangdoui_{variant}.stl"
    (OUT / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2))
    (ROOT / "model" / "validation.json").write_text(json.dumps(reports, ensure_ascii=False, indent=2))
    with zipfile.ZipFile(OUT / "yangdoui_parts.zip", "w", zipfile.ZIP_DEFLATED) as archive:
        for variant in ("original", "modern"):
            print_root = OUT / variant / "print"
            for path in sorted(print_root.rglob("*.stl")):
                archive.write(path, f"{variant}/{path.relative_to(print_root)}")
        archive.writestr(
            "PRINTING.txt",
            "Units: millimetres. Print one variant folder, not the assembled STL.\n"
            "rigid: 10 PLA or PETG parts, 0.2 mm layers, 4 walls, 30 percent infill.\n"
            "tpu: 2 TPU 95A arc rulers, 0.2 mm layers, 100 percent infill, slow print.\n"
            "Never print the rigid and tpu folders as one material job.\n"
            "Mounting and central screws: PETG recommended, 0.16 mm layers, 6 walls.\n"
            "spares_98_5 and spares_97 each contain a complete 3-screw backup set.\n"
            "Choose the 100, 98.5 or 97 percent screw set with the best fit.\n"
            "No supports are required in the supplied print orientations.\n"
            "The meridian ring is engraved-face down; screws are head down.\n"
            "Printed M4 threads may need one gentle trial fit; do not force a cold PLA screw.\n"
            "Original and modern variants have identical construction geometry.\n"
            "The two 480 mm TPU arc rulers can be bent to the required measuring arcs.\n",
        )
    print("Build and mesh validation complete")


if __name__ == "__main__":
    main()
