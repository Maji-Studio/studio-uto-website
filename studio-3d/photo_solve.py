"""Single-view metric reconstruction. Image picks use half-size hero pixels, origin at top left."""
import math

import numpy as np

CENTRE = np.array([625., 416.75])
WALL = -6.97
GLASS = 3.49

# Endpoints on uninterrupted straight edges. The truss runs parallel to the walls.
LINES = [
    (0, (701, 403), (1196, 344.2)), (0, (700.7, 355.8), (1196.4, 256)),
    (0, (718.7, 278.9), (812.5, 248.2)), (0, (971.5, 196.4), (1106, 153.1)),
    (0, (704.4, 580), (1206, 673.8)), (0, (720, 495.2), (1197.8, 515)),
    (1, (30, 615.8), (690, 580)), (1, (121.8, 105.1), (683.6, 215.1)),
    (1, (720, -3.5), (1249.6, 186.5)),
    (2, (29, 616), (71, 0)), (2, (693.2, 581), (697, 218)),
    (2, (950, 311), (955.2, 628)),
]
CORNERS = [((WALL, -3.45, 0), (30, 616)), ((WALL, 3.33, 0), (690, 580))]


def principal(q):
    return q[7:9] if len(q) > 7 else CENTRE


def axes(q):
    yaw, pitch, roll = q[3:6]
    fwd = np.array([-np.cos(yaw)*np.cos(pitch), np.sin(yaw)*np.cos(pitch), np.sin(pitch)])
    right = np.array([np.sin(yaw), np.cos(yaw), 0])
    up = np.cross(right, fwd)
    return np.array([right*np.cos(roll)+up*np.sin(roll), up*np.cos(roll)-right*np.sin(roll), fwd])


def project(q, xyz):
    x, y, z = axes(q) @ (np.array(xyz)-q[:3])
    return principal(q) + q[6]*np.array([x, -y])/z


def residual(q):
    basis = axes(q)
    errors = []
    for axis, a, b in LINES:
        a, b = np.array(a), np.array(b)
        # Incidence in homogeneous coordinates also works for near-infinite vanishing points.
        dx, dy, w = basis[:, axis]
        v = q[6]*np.array([dx, -dy]) + (principal(q)-a)*w
        normal = np.array([-v[1], v[0]])/np.linalg.norm(v)
        errors.append(normal @ (b-a))
    for p, uv in CORNERS:
        errors.extend(project(q, p)-uv)
    return np.array(errors)


def solve(shift=False):
    q = np.array([1.2, -3., 1.5, .58, .05, 0., 810.])
    if shift:
        q = np.r_[q, CENTRE]
    for _ in range(40):
        err = residual(q)
        jac = np.column_stack([(residual(q+d)-err)/1e-5 for d in np.eye(len(q))*1e-5])
        step = np.linalg.lstsq(jac, err, rcond=None)[0]
        if np.linalg.norm(step) < 1e-8:
            break
        q -= step
    return q


POSE = solve()


def intersect(uv, axis, value):
    u, v = np.array(uv)-principal(POSE)
    ray = np.array([u/POSE[6], -v/POSE[6], 1]) @ axes(POSE)
    return POSE[:3] + ray*((value-POSE[axis])/ray[axis])


def website(p):
    return [float(p[0]), float(p[2]), float(-p[1])]


# Glazing joints and centres of their projected shadow bars on the wall or slab.
SHADOWS = [
    ((783, 255), (637, 355), 0), ((735, 272), (680, 307), 0),
    ((1004, 182), (476, 543), 0), ((1112, 149), (421, 595), 0),
    ((783, 339), (637, 426), 0), ((1008, 504), (786, 621), 2),
    ((1118, 509), (851, 635), 2),
]


def shadow_errors(slopes):
    ray = np.r_[1., slopes]
    errors = []
    for opening, shadow, axis in SHADOWS:
        p = intersect(opening, 1, GLASS)
        hit = p + ray * (((WALL if axis == 0 else 0.)-p[axis])/ray[axis])
        errors.extend(project(POSE, hit)-shadow)
    return np.array(errors)


def solve_sun():
    slopes = np.array([.65, .72])
    for _ in range(8):
        err = shadow_errors(slopes)
        jac = np.column_stack([(shadow_errors(slopes+d)-err)/1e-5 for d in np.eye(2)*1e-5])
        slopes -= np.linalg.lstsq(jac, err, rcond=None)[0]
    return slopes


SUN_SLOPES = solve_sun()
SUN_AZ = math.degrees(math.atan2(1., SUN_SLOPES[0]))
SUN_EL = math.degrees(math.atan2(SUN_SLOPES[1], math.hypot(1., SUN_SLOPES[0])))
# 10–90% transitions measured in linear grey on vertical frame shadows.
# For a uniform solar disk, the middle 80% of the edge response spans .687 diameters.
PENUMBRA = [
    (-2.59,(475,506),6.95),(-2.59,(474,520),6.14),(-2.59,(475,495),6.93),
    (-5.41,(633,337),1.72),(-5.41,(633,328),1.77),(-6.31,(676,286),.80),
]


def solar_diameter():
    factors=[]
    widths=[]
    for frame_x, uv, width in PENUMBRA:
        hit=intersect(uv,0,WALL)
        du_dy=2*(project(POSE,hit+[0,.001,0])[0]-project(POSE,hit)[0])/.001
        dy=(frame_x-WALL)*(1+SUN_SLOPES[0]**2)/math.cos(math.radians(SUN_EL))
        factors.append(.687*du_dy*dy)
        widths.append(width)
    return math.degrees(np.dot(factors,widths)/np.dot(factors,factors))


SUN_SIZE = solar_diameter()
FOV = math.degrees(2*math.atan(CENTRE[1]/POSE[6]))

# These markers check the remodel separately from the camera's floor endpoints and line fit.
CHECKS = [
    ((-6.57,-3.,4.407),(121,109)), ((-6.57,-.067,4.407),(446,172)),
    ((-6.57,2.9,4.407),(683,218)), ((-5.41,GLASS,3.76),(783,255)),
    ((-1.66,GLASS,3.76),(1112,149)), ((-1.66,GLASS,1.09),(1121,508)),
    ((-2.59,GLASS,1.09),(1009,504)), ((-3.16,3.163,2.81),(922,306)),
    ((-3.16,3.163,.11),(926,614)), ((-3.16,3.163,1.9),(925,410)),
    ((-3.20,GLASS,2.81),(945,310)), ((-3.20,GLASS,2.23),(950,372)),
]


if __name__ == '__main__':
    print('Website position, target, vertical FOV', website(POSE), website(POSE[:3]+8*axes(POSE)[2]), FOV)
    print('Roll (deg)', math.degrees(POSE[5]), 'principal point', CENTRE*2)
    print('Camera residuals (px)', 2*residual(POSE))
    print('Sun azimuth, elevation, diameter', SUN_AZ, SUN_EL, SUN_SIZE)
    print('Shadow residuals (px)', 2*shadow_errors(SUN_SLOPES).reshape(-1,2))
    distances = 2*np.array([np.linalg.norm(project(POSE,p)-uv) for p,uv in CHECKS])
    print('Remodel marker RMS and maximum (2500 px)', np.sqrt(np.mean(distances**2)), max(distances))
