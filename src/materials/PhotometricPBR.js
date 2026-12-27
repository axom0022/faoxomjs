function cameraExposureEV100(aperture,shutterSeconds,iso){aperture=Math.max(.1,Number(aperture)||16);shutterSeconds=Math.max(1e-6,Number(shutterSeconds)||1/125);iso=Math.max(1,Number(iso)||100);return Math.log2(aperture*aperture/shutterSeconds*100/iso);}
function exposureMultiplier(ev100,compensation){return 1.2*Math.pow(2,-(Number(ev100)||0)+(Number(compensation)||0));}
function acesToneMap(rgb,exposure,out){out=out||rgb;exposure=exposure===undefined?1:exposure;for(var i=0;i<3;i++){var x=Math.max(0,rgb[i]*exposure);out[i]=Math.min(1,Math.max(0,(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14)));}return out;}
const PHOTOMETRIC_PBR_GLSL=`
float faoxomExposure(float aperture, float shutterSeconds, float iso, float compensation) {
  float ev100 = log2(aperture * aperture / max(shutterSeconds, 0.000001) * 100.0 / max(iso, 1.0));
  return 1.2 * exp2(-ev100 + compensation);
}
vec3 faoxomACES(vec3 value) {
  value = max(value, vec3(0.0));
  return clamp((value * (2.51 * value + 0.03)) / (value * (2.43 * value + 0.59) + 0.14), 0.0, 1.0);
}`;
const PHOTOMETRIC_PBR_WGSL=`
fn faoxomExposure(aperture: f32, shutterSeconds: f32, iso: f32, compensation: f32) -> f32 {
  let ev100 = log2(aperture * aperture / max(shutterSeconds, 0.000001) * 100.0 / max(iso, 1.0));
  return 1.2 * exp2(-ev100 + compensation);
}
fn faoxomACES(valueIn: vec3<f32>) -> vec3<f32> {
  let value = max(valueIn, vec3<f32>(0.0));
  return clamp((value * (2.51 * value + 0.03)) / (value * (2.43 * value + 0.59) + 0.14), vec3<f32>(0.0), vec3<f32>(1.0));
}`;
class PhotometricCameraSettings {
    constructor(options){options=options||{};this.aperture=options.aperture||16;this.shutterSeconds=options.shutterSeconds||1/125;this.iso=options.iso||100;this.compensation=options.compensation||0;}
    ev100(){return cameraExposureEV100(this.aperture,this.shutterSeconds,this.iso);}
    exposure(){return exposureMultiplier(this.ev100(),this.compensation);}
    write(out,offset){offset=offset||0;out[offset]=this.aperture;out[offset+1]=this.shutterSeconds;out[offset+2]=this.iso;out[offset+3]=this.compensation;return out;}
}
export { acesToneMap, cameraExposureEV100, exposureMultiplier, PHOTOMETRIC_PBR_GLSL, PHOTOMETRIC_PBR_WGSL, PhotometricCameraSettings };
