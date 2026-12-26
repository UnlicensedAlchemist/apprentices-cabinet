import bpy,math,struct,base64,json,os,sys,tempfile,subprocess
from mathutils import Vector
root=sys.argv[sys.argv.index("--")+1]
os.makedirs(root,exist_ok=True)
groups={
 "apple":("Apple",),"strawberry":("Strawberry","Embedded seed","Berry stem"),
 "pumpkin":("Ribbed pumpkin","Curved pumpkin stem","Pumpkin vine leaf"),
 "earth":("Earth",),"jupiter":("Jupiter",),"saturn":("Saturn",)
}
dg=bpy.context.evaluated_depsgraph_get()
def v3(v):return (float(v.x),float(v.z),-float(v.y))
def norm(v):
 l=math.sqrt(sum(x*x for x in v)) or 1
 return tuple(x/l for x in v)
def mat_info(mat):
 p=mat.node_tree.nodes.get("Principled BSDF")
 rgb=tuple(p.inputs["Base Color"].default_value)[:3]
 name=mat.name
 mode=1 if name in ("Rose red matte apple","Strawberry red","Pumpkin orange") else 2 if name in ("Hand colored Earth","Hand colored Jupiter") else 0
 return rgb,mode
for name,prefixes in groups.items():
 objs=[o for o in bpy.data.objects if o.type in ('MESH','CURVE') and any(o.name.startswith(x) for x in prefixes)]
 tris=[]
 for obj in objs:
  # Preserve seed position, size and color but use a small smooth
  # octahedral LOD: individual seeds are usually only a few screen pixels.
  if obj.name.startswith("Embedded seed"):
   local=[Vector(p) for p in [(1,0,0),(-1,0,0),(0,1,0),(0,-1,0),(0,0,1),(0,0,-1)]]
   inds=[(4,0,2),(4,2,1),(4,1,3),(4,3,0),(5,2,0),(5,1,2),(5,3,1),(5,0,3)]
   mat=obj.data.materials[0];rgb,mode=mat_info(mat);nm=obj.matrix_world.to_3x3().inverted().transposed()
   for face in inds:tris.append([(v3(obj.matrix_world@local[i]),v3((nm@local[i]).normalized()),rgb,mode,(0,0)) for i in face])
   continue
  ev=obj.evaluated_get(dg);me=ev.to_mesh();me.calc_loop_triangles()
  nm=ev.matrix_world.to_3x3().inverted().transposed()
  uv=me.uv_layers.active
  for tri in me.loop_triangles:
   mat=me.materials[tri.material_index] if me.materials else obj.active_material
   rgb,mode=mat_info(mat)
   corners=[]
   for li in tri.loops:
    vert=me.vertices[me.loops[li].vertex_index]
    p=v3(ev.matrix_world@vert.co)
    n=v3((nm@me.corner_normals[li].vector).normalized())
    tex=tuple(uv.data[li].uv) if uv else (0,0)
    corners.append((p,n,rgb,mode,tex))
   tris.append(corners)
  ev.to_mesh_clear()
 pts=[p for tri in tris for p,*_ in tri]
 low=[min(p[i] for p in pts) for i in range(3)];high=[max(p[i] for p in pts) for i in range(3)]
 # Keep the Blender body's location relative to its rings/leaves, but center
 # physical horizontal envelope and normalize to the current r/h hitbox.
 center=[(low[i]+high[i])/2 for i in range(3)]
 radius=max(math.hypot(p[0]-center[0],p[2]-center[2]) for p in pts)
 height=high[1]-low[1]
 index={};verts=bytearray();indices=[]
 def q16(x):return max(-32767,min(32767,round(x*32767)))
 def q8(x):return max(-127,min(127,round(x*127)))
 def color8(x):return max(0,min(255,round(x*255)))
 def uv16(x):return max(0,min(65535,round(x*65535)))
 for tri in tris:
  for p,n,rgb,mode,uv in tri:
   pp=((p[0]-center[0])/radius,(p[1]-center[1])*2/height,(p[2]-center[2])/radius)
   nn=norm((n[0]*radius,n[1]*height,n[2]*radius))
   raw=struct.pack("<hhhbbbBBBBxHHxx",*[q16(x) for x in pp],*[q8(x) for x in nn],*[color8(x) for x in rgb],mode,*[uv16(x) for x in uv])
   assert len(raw)==20
   if raw not in index:index[raw]=len(index);verts.extend(raw)
   indices.append(index[raw])
 assert len(index)<65536
 data={"vertices":base64.b64encode(verts).decode(),"indices":base64.b64encode(struct.pack("<"+"H"*len(indices),*indices)).decode(),"count":len(indices),"vertexCount":len(index)}
 out=os.path.join(root,name+".js")
 with open(out,"w") as f:f.write("/* Optimized mesh derived from the approved Blender model. */\n(globalThis.VoidSculptedModels ||= {})["+json.dumps(name)+"]="+json.dumps(data,separators=(",",":"))+";\n")
 print(name, len(index),len(indices)//3, os.path.getsize(out))

# Preserve the packed approved textures, only resize for runtime memory.
for name in ("earth","jupiter"):
 image=next(im for im in bpy.data.images if im.name.lower().startswith(name+".") and im.packed_file)
 with tempfile.NamedTemporaryFile(suffix=".png") as f:
  f.write(image.packed_file.data);f.flush()
  subprocess.run(["convert",f.name,"-resize","256x128","-strip","-define","png:compression-level=9",os.path.join(root,name+".png")],check=True)
