import React from "react";
import { Composition } from "remotion";
import { AirTransat236Short, AIRTRANSAT_FRAMES } from "./videos/airtransat/Bridge";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="AirTransat236Short" component={AirTransat236Short} durationInFrames={AIRTRANSAT_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
