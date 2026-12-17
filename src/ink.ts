import * as T from 'three'

// Draw the same ink stroke on static buildings, projected globe meshes and
// animated clothing. Opposite depth samples cancel on sloping streets.
export function inkPass(renderer:T.WebGLRenderer){
  const target=new T.WebGLRenderTarget(1,1,{
    depthTexture:new T.DepthTexture(1,1),colorSpace:T.SRGBColorSpace
  })
  const size=new T.Vector2(),pixel=new T.Vector2()
  const material=new T.ShaderMaterial({
    uniforms:{paint:{value:target.texture},depthMap:{value:target.depthTexture},pixel:{value:pixel}},
    depthWrite:false,depthTest:false,
    vertexShader:`varying vec2 v;
      void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      uniform sampler2D paint,depthMap;
      uniform vec2 pixel;
      varying vec2 v;
      float depth(vec2 p){return 1.-texture2D(depthMap,p).r;}
      float value(vec2 p){return dot(texture2D(paint,p).rgb,vec3(.26,.61,.13));}
      void main(){
        vec2 x=vec2(pixel.x,0.),y=vec2(0.,pixel.y);
        float center=depth(v);
        float dx=depth(v+x)+depth(v-x)-2.*center;
        float dy=depth(v+y)+depth(v-y)-2.*center;
        float stroke=smoothstep(.009,.046,max(abs(dx),abs(dy))/max(center,.0005));
        float detail=max(abs(value(v+x)-value(v-x)),abs(value(v+y)-value(v-y)));
        vec3 rgb=linearToOutputTexel(texture2D(paint,v)).rgb;
        float luma=dot(rgb,vec3(.26,.61,.13));
        float bands=floor(luma*9.)+smoothstep(.35,.65,fract(luma*9.));
        rgb=mix(vec3(luma),rgb,1.07)+.21*(bands/9.-luma);
        rgb=rgb*vec3(.89,.91,.88)+vec3(.062,.081,.099);
        float line=max(.76*stroke,.31*smoothstep(.14,.48,detail));
        gl_FragColor=vec4(mix(rgb,vec3(.105,.147,.18),line),1.);
      }`
  })
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material)
  const camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
  return {
    draw(scene:T.Scene,view:T.Camera){
      renderer.getDrawingBufferSize(size)
      target.setSize(size.x,size.y)
      pixel.set(1/size.x,1/size.y)
      renderer.setRenderTarget(target)
      renderer.render(scene,view)
      renderer.setRenderTarget(null)
      renderer.render(quad,camera)
    },
    dispose(){target.dispose();quad.geometry.dispose();material.dispose()}
  }
}
