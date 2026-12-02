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
            translate([(R - RING_W / 2) * cos(a), (R - RING_W / 2) * sin(a), -0.1])
                cylinder(d = 2.4, h = BOARD_H + 0.2, $fn = 32);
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
                cylinder(d = 2.4, h = RING_TOP - BOARD_H + 0.2, $fn = 32);
    }
}

module rotating_ring() {
    union() {
        difference() {
            translate([0, 0, UPPER_Z]) cylinder(r = SMALL_OUTER, h = RING_TOP - UPPER_Z, $fn = 240);
            translate([0, 0, UPPER_Z - 0.1]) cylinder(r = SMALL_INNER, h = RING_TOP - UPPER_Z + 0.2, $fn = 240);
        }
        translate([-0.5 * 6.24, -SMALL_OUTER, UPPER_Z])
            cube([6.24, 2 * SMALL_OUTER, RING_TOP - UPPER_Z]);
        translate([-SMALL_OUTER, -0.5 * 3.12, UPPER_Z])
            cube([2 * SMALL_OUTER, 3.12, RING_TOP - UPPER_Z]);
        translate([0, 0, UPPER_Z]) cylinder(r = 5, h = RING_TOP - UPPER_Z, $fn = 64);
    }
}

module protractor_plate() {
    difference() {
        arc_band(PLATE_R, 0, 0, 180, BOARD_H, 3.12, 1);
        for (a = [0:179]) {
            major = a % 5 == 0;
            radial_bar(a, PLATE_R - (major ? 5.2 : 3.0), PLATE_R - 0.1,
                       major ? 0.30 : 0.16, BOARD_H + 3.12 - MARK_DEPTH, MARK_DEPTH + 0.1);
        }
        for (a = [0:10:180])
            radial_bar(a, 0, PLATE_R - 5.4, 0.22,
                       BOARD_H + 3.12 - MARK_DEPTH, MARK_DEPTH + 0.1);
        for (a = [10:10:80])
            arc_band(PLATE_R * sin(a) + 0.11, PLATE_R * sin(a) - 0.11,
                     0, 180, BOARD_H + 3.12 - MARK_DEPTH, MARK_DEPTH + 0.1, 1);
        for (a = [0:10:180]) {
            value = variant == "original" ? 90 - abs(90 - a) : a;
            label = variant == "original" ? chinese_degrees(value) : str(value, "°");
            degree_text(label, a, PLATE_R - 7.3, BOARD_H + 3.12 - MARK_DEPTH,
                        variant == "original", variant == "original" ? 3.0 : 2.65);
        }
    }
}

module quadrant_ring() {
    z = RING_TOP;
    difference() {
        union() {
            arc_band(110, 107.8, 0, 90, z, 1.2, 1);
            radial_bar(0, 0, 110, 1.4, z, 1.2);
            radial_bar(90, 0, 110, 1.4, z, 1.2);
        }
        for (a = [0:90])
            radial_bar(a, 107.9, a % 10 == 0 ? 105.8 : 106.8, 0.18,
                       z + 1.2 - 0.25, 0.35);
    }
}

module latitude_slider() {
    y = 42;
    length = 2 * sqrt(SMALL_INNER * SMALL_INNER - y * y);
    z = RING_TOP + 1.2;
    difference() {
        translate([-length / 2, y - 2.34, z]) cube([length, 4.68, 1.2]);
        translate([-3.25, y - 2.45, z - 0.1]) cube([6.5, 3.22, 1.4]);
    }
}

module angle_ruler() {
    x = 35;
    length = sqrt(112 * 112 - x * x);
    z = RING_TOP + 2.4;
    translate([x - 0.8, 0, z]) cube([1.6, length, 1.2]);
}

module curved_ruler(index) {
    radius = 480 / (2 * PI);
    z = RING_TOP + 3.6 + index * 1.2;
    translate([index == 0 ? -7 : 7, 0, 0])
        arc_band(radius + 0.8, radius - 0.8, index * 180, index * 180 + 359,
                 z, 1.2, 1);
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
