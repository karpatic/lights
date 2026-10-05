"""Small native FreeCAD recipes; no FeaturePython proxies are serialized."""
import math

import FreeCAD as App
import Part


def bind(obj, prop, value):
    if isinstance(value, str):
        obj.setExpression(prop, value)
    elif prop.startswith("Placement.Base."):
        setattr(obj.Placement.Base, prop[-1], value)
    else:
        setattr(obj, prop, value)


def box(doc, name, length, width, height, x, y, z):
    obj = doc.addObject("Part::Box", name)
    for prop, value in zip(
        ("Length", "Width", "Height", "Placement.Base.x", "Placement.Base.y", "Placement.Base.z"),
        (length, width, height, x, y, z),
    ):
        if isinstance(value, str):
            obj.setExpression(prop, value)
        elif prop.startswith("Placement"):
            setattr(obj.Placement.Base, prop[-1], value)
        else:
            setattr(obj, prop, value)
    return obj


def cylinder(doc, name, radius, height, x, y, z):
    obj = doc.addObject("Part::Cylinder", name)
    for prop, value in (("Radius", radius), ("Height", height)):
        bind(obj, prop, value)
    for axis, value in zip(("x", "y", "z"), (x, y, z)):
        if isinstance(value, str):
            obj.setExpression("Placement.Base." + axis, value)
        else:
            setattr(obj.Placement.Base, axis, value)
    return obj


def fuse(doc, name, shapes):
    obj = doc.addObject("Part::MultiFuse", name)
    obj.Shapes = shapes
    obj.Refine = True
    return obj


def cut(doc, name, base, tool):
    obj = doc.addObject("Part::Cut", name)
    obj.Base, obj.Tool, obj.Refine = base, tool, True
    return obj


def polygon_prism(doc, name, points, height, z=0):
    profile = doc.addObject("Part::Feature", name + "Profile")
    vertices = [App.Vector(x, y, 0) for x, y in points]
    profile.Shape = Part.Face(Part.makePolygon(vertices + [vertices[0]]))
    obj = doc.addObject("Part::Extrusion", name)
    obj.Base = profile
    obj.DirMode = "Normal"
    obj.Solid = True
    bind(obj, "LengthFwd", height)
    bind(obj, "Placement.Base.z", z)
    return obj


def screw_boss(doc, name, x, y, bottom, height, radius, hole_radius):
    outer = cylinder(doc, name + "Outer", radius, height, x, y, bottom)
    bore = cylinder(doc, name + "Bore", hole_radius, height, x, y, bottom)
    return cut(doc, name, outer, bore)


def captive_nut_pocket(doc, name, x, y, across_flats, depth):
    radius = across_flats / math.sqrt(3)
    points = [(radius * math.cos(index * math.pi / 3),
               radius * math.sin(index * math.pi / 3)) for index in range(6)]
    obj = polygon_prism(doc, name, points, depth)
    bind(obj, "Placement.Base.x", x)
    bind(obj, "Placement.Base.y", y)
    return obj
