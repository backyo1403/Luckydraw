"use client";

import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";

/** Post-processing: ambient occlusion (contact shadows), bloom on lights, filmic tone mapping. */
export function Effects({ hq, cabin }: { hq: boolean; cabin: boolean }) {
  if (!hq)
    return (
      <EffectComposer multisampling={0}>
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    );
  if (cabin)
    return (
      <EffectComposer multisampling={0}>
        <N8AO aoRadius={0.45} distanceFalloff={0.6} intensity={2.2} quality="medium" halfRes />
        <Bloom luminanceThreshold={0.92} luminanceSmoothing={0.2} intensity={0.45} mipmapBlur />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <Vignette offset={0.3} darkness={0.45} />
        <SMAA />
      </EffectComposer>
    );
  return (
    <EffectComposer multisampling={0}>
      <Bloom luminanceThreshold={0.9} luminanceSmoothing={0.25} intensity={0.85} mipmapBlur />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette offset={0.3} darkness={0.5} />
      <SMAA />
    </EffectComposer>
  );
}
