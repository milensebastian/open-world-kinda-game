"""Bake CMU BVH (120 Hz ZYX) into avatar-space directions. Requires NumPy and SciPy."""
from pathlib import Path
import json, sys
import numpy as np
from scipy.spatial.transform import Rotation as R

from scipy.ndimage import gaussian_filter1d

def load(name):
    header, motion = Path(sys.argv[1],name+'.bvh').read_text().split('MOTION')
    data = np.loadtxt(motion.strip().splitlines()[2:])
    p, q, stack = {}, {}, []
    i=3
    for line in header.splitlines():
        f=line.split()
        if not f: continue
        if f[0] in ('ROOT','JOINT','End'): joint=f[1]
        if f[0]=='{': stack.append(joint)
        if f[0]=='}': stack.pop()
        if f[0]=='OFFSET': offset=np.array(f[1:],float)
        if f[0]=='CHANNELS':
            assert f[-3:]==['Zrotation','Yrotation','Xrotation']
            rot=R.from_euler('ZYX',data[:,i:i+3],degrees=True)
            i+=3
            if len(stack)==1:
                p[joint]=data[:,:3]
                q[joint]=rot
            else:
                parent=stack[-2]
                p[joint]=p[parent]+q[parent].apply(offset)
                q[joint]=q[parent]*rot
    across=(p['LeftArm']-p['RightArm'])[5:].mean(axis=0)
    yaw=np.arctan2(across[2],across[0])
    align=R.from_euler('y',yaw+np.pi)
    return {k:align.apply(v) for k,v in p.items()},align*q['Head']

def bake(name,start,end,count):
    p,h=load(name)
    idle=name=='77_02'
    run=name=='02_03'
    t=np.arange(start,end+1)
    def centered(a):
        return a-a[t].mean(axis=0)
    def unit(v):
        return v/np.linalg.norm(v,axis=1)[:,None]
    a=unit(p['RightArm']-p['LeftArm'])
    up=unit(p['Neck']-p['Hips'])
    head=centered((h*R.from_euler('y',np.pi)).as_euler('YXZ'))
    hip=p['Hips']
    def detrend(x):
        return centered(x-np.polyval(np.polyfit(t,x[t],1),np.arange(len(x))))
    # Remove the performer's neutral head tilt and travel. Keep weight shifts.
    data=[-centered(up[:,2])+(.14 if run else .025),-a[:,2],centered(a[:,1]),
          head[:,1]*.6,head[:,0]*.75,head[:,2]*.65,
          (centered(hip[:,0]) if idle else detrend(hip[:,0]))*.05,
          detrend(hip[:,1])*.052]
    for side in ['Right','Left']:
        for parent,child in [('Arm','ForeArm'),('ForeArm','Hand')]:
            data.extend(unit(p[side+child]-p[side+parent]).T)
        ankle=p[side+'Foot']
        toe=unit(p[side+'ToeBase']-ankle)
        height=ankle[:,1].copy()
        # Subtract floor slope estimated between consecutive strides.
        height-=np.arange(len(height))*(hip[end,1]-hip[start,1])/(end-start)
        data.extend([(hip[:,2]-ankle[:,2])*.056,(height-height[t].min())*.056,
                     np.arcsin(toe[:,1])+.29])
    samples=gaussian_filter1d(np.array(data).T,2,axis=0)[t]
    # Crossfade endpoints, retaining the middle of the take unchanged.
    u=np.linspace(0,1,len(samples))
    fade=np.maximum(0,1-np.minimum(u,1-u)/.14)
    samples+=(fade**2*(3-2*fade)*np.sign(.5-u))[:,None]*(samples[-1]-samples[0])*.5
    return np.stack([np.interp(np.arange(count)/count,u,v) for v in samples.T],axis=1).round(5).tolist()

clips=dict(idle=bake('77_02',48,888,168),walk=bake('02_01',70,202,36),run=bake('02_03',10,102,32))
Path('src/cmu.json').write_text(json.dumps(clips,separators=(',',':'))+'\n')

