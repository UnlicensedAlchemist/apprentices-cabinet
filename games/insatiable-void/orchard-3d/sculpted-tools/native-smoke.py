import ctypes as C, os, re, json, base64, struct, math, sys
from pathlib import Path
from PIL import Image
os.environ.setdefault("EGL_PLATFORM","surfaceless")
egl=C.CDLL("libEGL.so.1");gl=C.CDLL("libGLESv2.so.2")
I=C.c_int;U=C.c_uint;F=C.c_float;P=C.c_void_p;B=C.c_ubyte;S=C.c_char_p
def fn(lib,name,restype,*args):
 f=getattr(lib,name);f.restype=restype;f.argtypes=list(args);return f
ed=fn(egl,"eglGetDisplay",P,P)(None)
major=I();minor=I();assert fn(egl,"eglInitialize",U,P,C.POINTER(I),C.POINTER(I))(ed,C.byref(major),C.byref(minor))
assert fn(egl,"eglBindAPI",U,U)(0x30A0)
attrs=(I*15)(0x3033,1,0x3040,0x40,0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3025,24,0x3038)
config=P();n=I();assert fn(egl,"eglChooseConfig",U,P,C.POINTER(I),C.POINTER(P),I,C.POINTER(I))(ed,attrs,C.byref(config),1,C.byref(n)) and n.value
W,H=1000,640
surf=fn(egl,"eglCreatePbufferSurface",P,P,P,C.POINTER(I))(ed,config,(I*5)(0x3057,W,0x3056,H,0x3038));assert surf
ctx=fn(egl,"eglCreateContext",P,P,P,P,C.POINTER(I))(ed,config,None,(I*3)(0x3098,3,0x3038));assert ctx
assert fn(egl,"eglMakeCurrent",U,P,P,P,P)(ed,surf,surf,ctx)
def g(name,restype,*args):return fn(gl,name,restype,*args)
print("Native GLES:",g("glGetString",S,U)(0x1F02))
folder=Path(__file__).resolve().parent.parent
src=(folder/"sculpted-renderer.js").read_text()
def shader(kind,source):
 s=g("glCreateShader",U,U)(kind);data=S(source.encode())
 g("glShaderSource",None,U,I,C.POINTER(S),P)(s,1,C.byref(data),None);g("glCompileShader",None,U)(s)
 status=I();g("glGetShaderiv",None,U,U,C.POINTER(I))(s,0x8B81,C.byref(status))
 if not status.value:
  log=C.create_string_buffer(4096);g("glGetShaderInfoLog",None,U,I,P,P)(s,4096,None,log);raise RuntimeError(log.value)
 return s
vs=shader(0x8B31,re.search(r"const vertex=`(.*?)`;",src,re.S)[1]);fs=shader(0x8B30,re.search(r"const fragment=`(.*?)`;",src,re.S)[1])
pr=g("glCreateProgram",U)();g("glAttachShader",None,U,U)(pr,vs);g("glAttachShader",None,U,U)(pr,fs);g("glLinkProgram",None,U)(pr);st=I();g("glGetProgramiv",None,U,U,C.POINTER(I))(pr,0x8B82,C.byref(st));assert st.value
g("glUseProgram",None,U)(pr);g("glViewport",None,I,I,I,I)(0,0,W,H);g("glClearColor",None,F,F,F,F)(.25,.30,.40,1);g("glEnable",None,U)(0x0B71);g("glDepthFunc",None,U)(0x0203);g("glClear",None,U)(0x4100)
loc=lambda n:g("glGetUniformLocation",I,U,S)(pr,n.encode())
g("glUniform2f",None,I,F,F)(loc("uCamera"),0,0);g("glUniform2f",None,I,F,F)(loc("uViewport"),W,H);g("glUniform1f",None,I,F)(loc("uScale"),145);g("glUniform2f",None,I,F,F)(loc("uTilt"),.76,math.sqrt(1-.76**2));g("glUniform3f",None,I,F,F,F)(loc("uHole"),0,0,1);g("glUniform1i",None,I,I)(loc("uTexture"),0)
def gen(typ):
 v=U();g("glGen"+typ,None,I,C.POINTER(U))(1,C.byref(v));return v.value
def buffer(target,raw):
 v=gen("Buffers");g("glBindBuffer",None,U,U)(target,v);g("glBufferData",None,U,C.c_size_t,P,U)(target,len(raw),C.cast(C.create_string_buffer(raw),P),0x88E4);return v
def attr(i,n,t,normalize,stride,off,inst=0):
 g("glEnableVertexAttribArray",None,U)(i)
 g("glVertexAttribPointer",None,U,I,U,B,I,P)(i,n,t,normalize,stride,P(off))
 if inst:g("glVertexAttribDivisor",None,U,U)(i,1)
def texture(name):
 tex=gen("Textures");g("glBindTexture",None,U,U)(0x0DE1,tex)
 if name in ("earth","jupiter"):
  im=Image.open(folder/"sculpted"/(name+".png")).convert("RGBA").transpose(Image.Transpose.FLIP_TOP_BOTTOM);w,h=im.size;raw=im.tobytes()
 else:w=h=1;raw=bytes([255]*4)
 g("glTexImage2D",None,U,I,I,I,I,I,U,U,P)(0x0DE1,0,0x1908,w,h,0,0x1908,0x1401,C.cast(C.create_string_buffer(raw),P))
 for param,val in [(0x2801,0x2601),(0x2800,0x2601),(0x2802,0x812F),(0x2803,0x812F)]:g("glTexParameteri",None,U,U,I)(0x0DE1,param,val)
def draw(name,x,z,r,h,col,y=None,angles=(0,0,0)):
 s=(folder/"sculpted"/(name+".js")).read_text();d=json.loads(s[s.index("]={")+2:].rstrip(";\n"))
 vao=gen("VertexArrays");g("glBindVertexArray",None,U)(vao);buffer(0x8892,base64.b64decode(d["vertices"]))
 for a in [(0,3,0x1402,1,20,0),(1,3,0x1400,1,20,6),(2,3,0x1401,1,20,9),(3,1,0x1401,0,20,12),(4,2,0x1403,1,20,14)]:attr(*a)
 buffer(0x8893,base64.b64decode(d["indices"]));buffer(0x8892,struct.pack("<11f",x,h/2 if y is None else y,z,r,h,*angles,*col))
 for a in [(5,3,0x1406,0,44,0,1),(6,2,0x1406,0,44,12,1),(7,3,0x1406,0,44,20,1),(8,3,0x1406,0,44,32,1)]:attr(*a)
 texture(name);g("glDrawElementsInstanced",None,U,I,U,P,I)(4,d["count"],0x1403,None,1);err=g("glGetError",U)();assert not err,hex(err)
def pixel(x,y):
 b=(B*4)();g("glReadPixels",None,I,I,I,I,U,U,P)(x,H-1-y,1,1,0x1908,0x1401,b);return tuple(b)
draw("apple",-2,-1.15,.78,1.42,(.62,.04,.05));draw("strawberry",0,-1.15,.70,1.35,(.76,.06,.06));draw("pumpkin",2,-1.15,.88,1.36,(.85,.26,.04))
draw("earth",-2,1.55,.79,1.58,(.5,.5,.5),angles=(1.2,0,0));draw("jupiter",0,1.55,.84,1.68,(.5,.5,.5),angles=(.4,0,0));draw("saturn",2,1.55,.99,1.3,(.5,.5,.5))
raw=(B*(W*H*4))();g("glReadPixels",None,I,I,I,I,U,U,P)(0,0,W,H,0x1908,0x1401,raw);im=Image.frombytes("RGBA",(W,H),bytes(raw)).transpose(Image.Transpose.FLIP_TOP_BOTTOM);im.save(sys.argv[1] if len(sys.argv)>1 else "/tmp/void-sculpted-preview.png")
# The same actual shader must discard models wholly below the board outside
# the aperture, but paint the submerged model seen through it.
g("glClear",None,U)(0x4100);bg=pixel(W//2,H//2)
draw("apple",2,0,.3,.6,(.8,.04,.04),y=-.5);assert pixel(int(W*.5+2*145),int(H*.55+.5*math.sqrt(1-.76**2)*145))==bg
draw("apple",0,0,.3,.6,(.8,.04,.04),y=-.5);assert pixel(W//2,int(H*.55+.5*math.sqrt(1-.76**2)*145))!=bg
print("GLSL compiled, six actual meshes rendered, below-floor aperture clipping verified.")
