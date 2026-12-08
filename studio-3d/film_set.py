"""Portable film equipment. Each prop is a single export node."""
import math

import bpy
from mathutils import Vector
from mesh_parts import Parts

METAL = "Stainless steel"
BLACK = "Graphite"
PAPER = "Drawing paper"
WOOD = "Honey beech"
SET = {
    "softbox": {"position": [-4.48, 2.20, 1.96], "target": [-6.04, 1.35, -.42]},
    "fresnel": {"position": [-3.88, 2.18, -1.68], "target": [-4.42, 1.92, 1.36]},
    "camera": {"position": [2.8, 1.5, 0], "target": [-7, 2.5, 0], "fov": 50},
}


def three(p):
    return Vector((p[0],-p[2],p[1]))


def stand(p,x,y,h,r=.32):
    p.tube((x,y,.07),(x,y,.20),.022,METAL)
    p.tube((x,y,h*.54),(x,y,h),.022,METAL)
    p.tube((x,y,.20),(x,y,h*.54),.034,BLACK)
    for i in range(3):
        a = i*math.tau/3
        foot = (x+r*math.cos(a),y+r*math.sin(a),.024)
        p.tube((x,y,.32),foot,.015,METAL)
        p.tube((x,y,.08),foot,.011,METAL)


def build(scene):
    def finish(p,name):
        return p.finish(scene,"Film set • "+name)

    p = Parts()
    x = -6.12
    for y in [-1.78,1.78]:
        stand(p,x,y,2.95)
    for left, right in [(-1.82,-1.58),(1.58,1.82)]:
        p.tube((x,left,2.86),(x,right,2.86),.025,METAL)
    p.tube((x,-1.58,2.86),(x,1.58,2.86),.075,PAPER,24)
    profile = [(x+.075,2.86),(x+.075,.50)]
    for i in range(1,13):
        a=i*math.pi/24
        profile.append((x+.075+.49*(1-math.cos(a)),.50-.49*math.sin(a)))
    profile.append((-3.98,.01))
    verts=[(u,y,z) for u,z in profile for y in (-1.55,1.55)]
    p.part(verts,[(i,i+2,i+3,i+1) for i in range(0,len(verts)-2,2)],PAPER,"sweep")
    sweep = finish(p,"paper sweep")
    # A continuous sheet has a continuous normal through the cove. The roll
    # ends and the stand hardware retain their separate, flat faces.
    for first,count,shape in p.pieces:
        if p.slots[p.indices[first]] == PAPER:
            sides = count-2 if shape == "tube" else count
            for face in sweep.data.polygons[first:first+sides]:
                face.use_smooth = True

    p = Parts()
    x,y=-5.35,1.46
    for i in range(3):
        a=i*math.tau/3+.6
        foot=Vector((x+.53*math.cos(a),y+.53*math.sin(a),.025))
        top=Vector((x,y,1.29))
        p.tube(top,top.lerp(foot,.58),.033,BLACK)
        p.tube(top.lerp(foot,.54),foot,.021,METAL)
        p.tube((x,y,.26),top.lerp(foot,.68),.014,BLACK)
    p.box((x,y,1.42),(.33,.22,.25),BLACK)
    p.box((x+.18,y,1.43),(.10,.24,.19),"Rubber")
    p.tube((x-.16,y,1.45),(x-.36,y,1.45),.092,BLACK,16)
    p.tube((x-.36,y,1.45),(x-.40,y,1.45),.107,"Rubber",16)
    p.box((x-.416,y,1.45),(.036,.33,.24),BLACK)
    p.box((x+.04,y,1.61),(.055,.23,.13),BLACK)
    p.tube((x+.02,y,1.31),(x+.41,y-.16,1.11),.017,BLACK)
    p.box((x-.015,y+.16,1.62),(.15,.028,.094),BLACK)
    for dy in [-.064,.064]:
        p.tube((x-.40,y+dy,1.32),(x+.12,y+dy,1.32),.009,METAL)
    # Turn the camera toward the centre of the sweep so its side profile reads.
    a=.57
    p.vertices=[(x+(u-x)*math.cos(a)-(v-y)*math.sin(a),
                 y+(u-x)*math.sin(a)+(v-y)*math.cos(a),z) for u,v,z in p.vertices]
    finish(p,"cinema camera and tripod")

    for key in ["softbox","fresnel"]:
        config=SET[key]
        lens=three(config["position"])
        d=(three(config["target"])-lens).normalized()
        lens-=d*.012
        p=Parts()
        rear=lens-d*(.47 if key=="softbox" else .30)
        stand(p,rear.x,rear.y,rear.z)
        if key=="softbox":
            # Eight-sided fabric hood, white diffusion fabric just inside its lip.
            p.tube(rear,lens,.10,BLACK,8,.36)
            p.disc(lens+.004*d,d,.33,"Opal diffuser",8)
        else:
            p.tube(rear,lens,.13,BLACK,16)
            p.disc(lens+.004*d,d,.10,"Opal diffuser",16)
            side=d.cross(Vector((0,0,1))).normalized()
            up=side.cross(d)
            for a in (0,math.pi/2,math.pi,3*math.pi/2):
                v=side*math.cos(a)+up*math.sin(a)
                w=d.cross(v)
                p.part([lens+v*.105+w*.11,lens+v*.105-w*.11,
                        lens+v*.18-w*.08+d*.11,lens+v*.18+w*.08+d*.11],[(0,1,2,3)],BLACK)
        finish(p,key)

    p=Parts()
    for x,y,z,w in [(-5.50,2.16,.10,.5),(-5.50,2.16,.25,.47),(-5.05,2.29,.075,.43)]:
        p.box((x,y,z),(w,.30,.20 if z==.10 else .10),WOOD)
        p.box((x+w/2+.001,y,z),(.002,.085,.018),BLACK)
    finish(p,"apple boxes")

    p=Parts()
    x,y=-4.52,-1.02
    for dy in [-.22,.22]:
        for k in [-1,1]:
            p.tube((x+k*.24,y+dy,.02),(x-k*.20,y+dy,.61),.023,WOOD)
        p.tube((x+.19,y+dy,.42),(x+.23,y+dy,.89),.022,WOOD)
        p.tube((x-.18,y+dy,.60),(x+.22,y+dy,.60),.022,WOOD)
    p.box((x,y,.46),(.40,.46,.024),BLACK)
    p.box((x+.226,y,.80),(.028,.47,.17),BLACK)
    finish(p,"director chair")


def lamps(scene):
    lights=[]
    for name,kind,watts in [("softbox","AREA",110),("fresnel","SPOT",475)]:
        config=SET[name]
        data=bpy.data.lights.new("Set "+name,kind)
        data.energy=watts
        if kind=="AREA":
            data.shape="DISK"
            data.size=.58
            data.spread=math.radians(62)
        else:
            data.spot_size=math.radians(45)
            data.spot_blend=.85
            data.shadow_soft_size=.07
        obj=bpy.data.objects.new(data.name,data)
        scene.collection.objects.link(obj)
        pos=three(config["position"])
        d=(three(config["target"])-pos).normalized()
        obj.location=pos
        obj.rotation_euler=d.to_track_quat('-Z','Y').to_euler()
        lights.append(obj)
    return lights
