import * as T from 'three'
import {radius} from './planet'

// Bake the silhouettes once, looking out from the center of the planet.
// Sampling in cloud-local directions makes the shade follow the same orbit.
function cloudMask(renderer:T.WebGLRenderer,clouds:T.InstancedMesh){
  const mask=new T.WebGLCubeRenderTarget(256,{depthBuffer:false})
  const scene=new T.Scene()
  scene.background=new T.Color(0)
  const white=new T.MeshBasicMaterial({depthTest:false})
  const copy=new T.InstancedMesh(clouds.geometry,white,clouds.count)
  copy.instanceMatrix.copy(clouds.instanceMatrix)
  scene.add(copy)
  new T.CubeCamera(1,radius*2,mask).update(renderer,scene)
  copy.dispose()
  white.dispose()
  return mask
}

// Draw the same ink stroke on static buildings, projected globe meshes and
// animated clothing. Opposite depth samples cancel on sloping streets.
export function inkPass(renderer:T.WebGLRenderer){
  const target=new T.WebGLRenderTarget(1,1,{
    depthTexture:new T.DepthTexture(1,1),colorSpace:T.SRGBColorSpace
  })
  let mask:T.WebGLCubeRenderTarget|undefined
  const clipToCloud=new T.Matrix4()
  const size=new T.Vector2(),pixel=new T.Vector2()
  const material=new T.ShaderMaterial({
    uniforms:{paint:{value:target.texture},depthMap:{value:target.depthTexture},pixel:{value:pixel},
      cloudMask:{value:null as T.CubeTexture|null},shade:{value:false},clipToCloud:{value:clipToCloud}},
    depthWrite:false,depthTest:false,
    vertexShader:`varying vec2 v;
      void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      uniform sampler2D paint,depthMap;
      uniform vec2 pixel;
      uniform samplerCube cloudMask;
      uniform bool shade;
      uniform mat4 clipToCloud;
      varying vec2 v;
      float depth(vec2 p){return 1.-texture2D(depthMap,p).r;}
      float value(vec2 p){return dot(texture2D(paint,p).rgb,vec3(.26,.61,.13));}
      void main(){
        vec2 x=vec2(pixel.x,0.),y=vec2(0.,pixel.y);
        float center=depth(v);
        float dx=depth(v+x)+depth(v-x)-2.*center;
        float dy=depth(v+y)+depth(v-y)-2.*center;
        // Trace only the foreground side of each silhouette.
        float stroke=smoothstep(.018,.084,max(-dx,-dy)/max(center,.0005));
        float detail=max(abs(value(v+x)-value(v-x)),abs(value(v+y)-value(v-y)));
        vec3 rgb=linearToOutputTexel(texture2D(paint,v)).rgb;
        float luma=dot(rgb,vec3(.26,.61,.13));
        float bands=floor(luma*7.)+smoothstep(.43,.57,fract(luma*7.));
        rgb=mix(vec3(luma),rgb, .91)+.15*(bands/7.-luma);
        rgb=rgb*vec3(.89,.91,.89)+vec3(.054,.069,.073);
        if(shade && center>0.){
          vec4 p=clipToCloud*vec4(v*2.-1.,1.-2.*center,1.);
          vec3 ground=p.xyz/p.w;
          // Keep the cloud tops and the sky bright. Offset toward the sun
          // so a sliver of the shadow remains visible from directly above.
          float receiver=1.-smoothstep(${radius+7}.0,${radius+11}.0,length(ground));
          float shadow=textureCube(cloudMask,ground+vec3(-2.,3.,2.)).r;
          rgb*=1.-vec3(.25,.19,.14)*receiver*shadow;
        }
        float line=max(.81*stroke,.29*smoothstep(.09,.36,detail));
        gl_FragColor=vec4(mix(rgb,vec3(.105,.147,.18),line),1.);
      }`
  })
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material)
  const camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
  return {
    draw(scene:T.Scene,view:T.Camera,clouds:T.InstancedMesh|null){
      material.uniforms.shade.value=!!clouds
      if(clouds){
        mask??=cloudMask(renderer,clouds)
        material.uniforms.cloudMask.value=mask.texture
      }
      renderer.getDrawingBufferSize(size)
      target.setSize(size.x,size.y)
      pixel.set(1/size.x,1/size.y)
      renderer.setRenderTarget(target)
      renderer.render(scene,view)
      renderer.setRenderTarget(null)
      if(clouds)clipToCloud.copy(clouds.matrixWorld).invert().multiply(view.matrixWorld).multiply(view.projectionMatrixInverse)
      renderer.render(quad,camera)
    },
    dispose(){mask?.dispose();target.dispose();quad.geometry.dispose();material.dispose()}
  }
}
// Use the scene's shadowed direct light to separate two painted tones.
// Keep the existing skinning, atlas, instancing and globe shader hooks.
export function celPaint(scene:T.Scene){
  const seen=new Set<T.Material>()
  scene.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    for(const m of Array.isArray(o.material)?o.material:[o.material]){
      if(seen.has(m)||!(m instanceof T.MeshStandardMaterial||m instanceof T.MeshLambertMaterial))continue
      seen.add(m)
      const before=m.onBeforeCompile,key=m.customProgramCacheKey()
      m.customProgramCacheKey=()=>key+'-paint-v1'
      m.onBeforeCompile=function(shader,renderer){
        before.call(this,shader,renderer)
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 celPigment=diffuseColor.rgb;
          float facing=dot(reflectedLight.directDiffuse,vec3(.3,.59,.11))/max(.002,dot(celPigment,vec3(.3,.59,.11)));
          float lightBand=smoothstep(.075,.116,facing);
          vec3 shade=mix(vec3(.43,.51,.53),vec3(.99,1.,.93),lightBand);
          outgoingLight=celPigment*shade+totalEmissiveRadiance*.42;
          #include <opaque_fragment>
        `)
      }
    }
  })
}
