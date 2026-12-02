variant = "modern";
part = "all";

R = 120;
RING_W = 4.68;
INNER_R = R - RING_W;
SMALL_OUTER = 115.0;
SMALL_INNER = 111.88;
BOARD_H = 8;
RING_TOP = 14.24;
UPPER_Z = 11.12;
PLATE_R = 114.85;
PLATE_H = 2.9;
ROTATE_Z = BOARD_H + PLATE_H;
ROTATE_TOP = ROTATE_Z + 3.12;
QUADRANT_Z = ROTATE_TOP + 1.2;
QUADRANT_TOP = QUADRANT_Z + 1.2;
MARK_DEPTH = 0.35;

function original_degrees(a) = 90 - abs(90 - (a % 180));
function chinese_degrees(n) =
    n == 0 ? "〇" : n == 10 ? "十" : n == 20 ? "二十" :
    n == 30 ? "三十" : n == 40 ? "四十" : n == 50 ? "五十" :
    n == 60 ? "六十" : n == 70 ? "七十" : n == 80 ? "八十" :
    n == 90 ? "九十" : "";

module arc_band(ro, ri, a0, a1, z, h, step = 2) {
    outer = [for (a = [a0:step:a1]) [ro * cos(a), ro * sin(a)]];
    outer_end = (a1 - a0) % step == 0 ? [] : [[ro * cos(a1), ro * sin(a1)]];
    inner = [for (a = [a1:-step:a0]) [ri * cos(a), ri * sin(a)]];
    inner_end = (a1 - a0) % step == 0 ? [] : [[ri * cos(a0), ri * sin(a0)]];
    translate([0, 0, z])
        linear_extrude(height = h)
            polygon(concat(outer, outer_end, inner, inner_end));
}

module radial_bar(a, r0, r1, width, z, h) {
    rotate([0, 0, a])
        translate([(r0 + r1) / 2, 0, z + h / 2])
            cube([r1 - r0, width, h], center = true);
}

module helical_thread(root_r, crest_r, pitch, length) {
    stations = ceil(length / pitch * 48);
    points = [
        for (i = [0:stations])
            for (profile = [[root_r, -pitch * 0.44], [crest_r, -0.07],
                            [crest_r, 0.07], [root_r, pitch * 0.44]])
                let (a = i * 360 / 48, z = i * pitch / 48)
                [profile[0] * cos(a), profile[0] * sin(a), z + profile[1]]
    ];
    faces = concat(
        [for (i = [0:stations - 1], j = [0:3])
            each [[i * 4 + j, i * 4 + (j + 1) % 4, (i + 1) * 4 + (j + 1) % 4],
                  [i * 4 + j, (i + 1) * 4 + (j + 1) % 4, (i + 1) * 4 + j]]],
        [[3, 2, 1, 0], [stations * 4, stations * 4 + 1, stations * 4 + 2, stations * 4 + 3]]
    );
    polyhedron(points = points, faces = faces);
}

module internal_m4_thread(length) {
    union() {
        cylinder(r = 1.65, h = length, $fn = 48);
        helical_thread(1.55, 2.15, 0.7, length);
    }
}

module external_m4_thread(length) {
    helical_thread(1.45, 2.0, 0.7, length);
}

module screw_head(z) {
    union() {
        translate([0, 0, z]) cylinder(r = 4.8, h = 2.2, $fn = 64);
        for (a = [0:30:330])
            rotate([0, 0, a]) translate([4.7, 0, z])
                cylinder(r = 0.65, h = 2.2, $fn = 16);
    }
}

module degree_text(value, a, radius, z, original = false, size = 2.15) {
    rotate([0, 0, a])
        translate([radius, 0, z])
            rotate([0, 0, 90])
                linear_extrude(height = MARK_DEPTH + 0.1)
                    text(value, size = size,
                         font = original ? "Noto Serif CJK TC" : "DejaVu Sans",
                         halign = "center", valign = "center");
}

module base_plate() {
    difference() {
        translate([-130, -130, 0]) cube([260, 260, BOARD_H]);
        translate([-0.15, -116, BOARD_H - 0.25]) cube([0.3, 232, 0.35]);
        translate([-116, -0.15, BOARD_H - 0.25]) cube([232, 0.3, 0.35]);
        for (a = [225, 315])
            translate([(R - RING_W / 2) * cos(a), (R - RING_W / 2) * sin(a), 2])
                union() {
                    translate([0, 0, -0.4]) cylinder(r = 2.15, h = 0.6, $fn = 48);
                    internal_m4_thread(6);
                }
    }
}

module meridian_ring() {
    difference() {
        union() {
            arc_band(R, INNER_R, 0, 180, UPPER_Z, RING_TOP - UPPER_Z, 1);
            arc_band(R, INNER_R, 180, 360, BOARD_H, RING_TOP - BOARD_H, 1);
        }
        for (a = [0:359]) {
            major = a % 5 == 0;
            radial_bar(a, R - (major ? 3.0 : 1.8), R - 0.15,
                       major ? 0.28 : 0.16, RING_TOP - MARK_DEPTH, MARK_DEPTH + 0.1);
        }
        for (a = [0:10:350]) {
            value = variant == "original" ? original_degrees(a) : a;
            label = variant == "original" ? chinese_degrees(value) : str(value, "°");
            degree_text(label, a, R - 2.0, RING_TOP - MARK_DEPTH,
                        variant == "original", variant == "original" ? 2.15 : 1.85);
        }
        for (a = [225, 315])
            translate([(R - RING_W / 2) * cos(a), (R - RING_W / 2) * sin(a), BOARD_H - 0.1])
                cylinder(d = 4.5, h = RING_TOP - BOARD_H + 0.2, $fn = 48);
    }
}

module rotating_ring() {
    difference() {
        union() {
            difference() {
                translate([0, 0, ROTATE_Z]) cylinder(r = SMALL_OUTER, h = 3.12, $fn = 240);
                translate([0, 0, ROTATE_Z - 0.1]) cylinder(r = SMALL_INNER, h = 3.32, $fn = 240);
            }
            translate([-0.5 * 6.24, -SMALL_OUTER, ROTATE_Z])
                cube([6.24, 2 * SMALL_OUTER, 3.12]);
            translate([-SMALL_OUTER, -0.5 * 3.12, ROTATE_Z])
                cube([2 * SMALL_OUTER, 3.12, 3.12]);
            translate([0, 0, ROTATE_Z]) cylinder(r = 5.5, h = 3.12, $fn = 64);
        }
        translate([0, 0, ROTATE_Z]) internal_m4_thread(3.12);
    }
}

module protractor_plate() {
    difference() {
        arc_band(PLATE_R, 0, 0, 180, BOARD_H, PLATE_H, 1);
        translate([0, 0, BOARD_H - 0.1]) cylinder(r = 2.15, h = PLATE_H + 0.2, $fn = 48);
        for (a = [0:179]) {
            major = a % 5 == 0;
            radial_bar(a, PLATE_R - (major ? 5.2 : 3.0), PLATE_R - 0.1,
                       major ? 0.30 : 0.16, BOARD_H + PLATE_H - MARK_DEPTH, MARK_DEPTH + 0.1);
        }
        for (a = [0:10:180])
            radial_bar(a, 0, PLATE_R - 5.4, 0.22,
                       BOARD_H + PLATE_H - MARK_DEPTH, MARK_DEPTH + 0.1);
        for (a = [10:10:80])
            arc_band(PLATE_R * sin(a) + 0.11, PLATE_R * sin(a) - 0.11,
                     0, 180, BOARD_H + PLATE_H - MARK_DEPTH, MARK_DEPTH + 0.1, 1);
        for (a = [0:10:180]) {
            value = variant == "original" ? 90 - abs(90 - a) : a;
            label = variant == "original" ? chinese_degrees(value) : str(value, "°");
            degree_text(label, a, PLATE_R - 7.3, BOARD_H + PLATE_H - MARK_DEPTH,
                        variant == "original", variant == "original" ? 3.0 : 2.65);
        }
    }
}

module quadrant_ring() {
    z = QUADRANT_Z;
    difference() {
        union() {
            arc_band(110, 107.8, 0, 90, z, 1.2, 1);
            radial_bar(0, 0, 110, 1.4, z, 1.2);
            radial_bar(90, 0, 110, 1.4, z, 1.2);
        }
        translate([0, 0, z - 0.1]) cylinder(d = 4.0, h = 1.4, $fn = 48);
        for (a = [0:90])
            radial_bar(a, 107.9, a % 10 == 0 ? 105.8 : 106.8, 0.18,
                       z + 1.2 - 0.25, 0.35);
    }
}

module latitude_slider() {
    y = 42;
    length = 2 * sqrt(SMALL_INNER * SMALL_INNER - y * y) - 0.6;
    z = ROTATE_TOP;
    difference() {
        translate([-length / 2, y - 2.34, z]) cube([length, 4.68, 1.2]);
        translate([-3.4, y - 2.45, z - 0.1]) cube([6.8, 3.5, 1.4]);
    }
}

module angle_ruler() {
    x = 35;
    length = sqrt(112 * 112 - x * x);
    z = QUADRANT_TOP;
    translate([x - 0.8, 0, z]) cube([1.6, length, 1.2]);
}

module curved_ruler(index) {
    radius = 480 / (2 * PI);
    z = QUADRANT_TOP + 1.2 + index * 0.8;
    translate([index == 0 ? -7 : 7, 0, 0])
        arc_band(radius + 1.0, radius - 1.0, index * 180, index * 180 + 359,
                 z, 0.8, 1);
}

module mount_screw(a) {
    translate([(R - RING_W / 2) * cos(a), (R - RING_W / 2) * sin(a), 0]) {
        translate([0, 0, 2]) {
            cylinder(r = 1.5, h = 12.54, $fn = 48);
            external_m4_thread(6);
        }
        screw_head(14.44);
    }
}

module central_retainer() {
    translate([0, 0, ROTATE_Z]) {
        cylinder(r = 1.5, h = QUADRANT_TOP - ROTATE_Z + 0.2, $fn = 48);
        external_m4_thread(3.12);
    }
    screw_head(QUADRANT_TOP + 0.15);
}

module assembly() {
    base_plate();
    meridian_ring();
    protractor_plate();
    rotating_ring();
    quadrant_ring();
    latitude_slider();
    angle_ruler();
    curved_ruler(0);
    curved_ruler(1);
    mount_screw(225);
    mount_screw(315);
    central_retainer();
}

if (part == "all") assembly();
else if (part == "base_plate") base_plate();
else if (part == "meridian_ring") meridian_ring();
else if (part == "protractor_plate") protractor_plate();
else if (part == "rotating_ring") rotating_ring();
else if (part == "quadrant_ring") quadrant_ring();
else if (part == "latitude_slider") latitude_slider();
else if (part == "angle_ruler") angle_ruler();
else if (part == "curved_ruler_1") curved_ruler(0);
else if (part == "curved_ruler_2") curved_ruler(1);
else if (part == "mount_screw_1") mount_screw(225);
else if (part == "mount_screw_2") mount_screw(315);
else if (part == "central_retainer") central_retainer();
