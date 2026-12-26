import { View } from "react-native";
import Svg, { G, Path } from "react-native-svg";
import { Txt } from "./ui";

/** The Redeemed "R", the same drawing as frontend/components/Logo.tsx. */
export const LogoMark = ({ height }: { height: number }) => (
  <Svg viewBox="0 0 88 149" height={height} width={(height * 88) / 149} fill="none">
    <G strokeWidth={15}>
      <Path stroke="#858585" d="M0 7.5A80 80 0 0 1 57.8 142.8" />
      <Path stroke="#4F4F4F" d="M0 34A53.5 53.5 0 0 1 38.7 124.5" />
      <Path stroke="#0B0B0B" d="M0 60.4A27.1 27.1 0 0 1 0 114.6" />
    </G>
    <Path fill="#0B0B0B" d="M0 107.1V122l27 27h19.2L16.6 117.9Z" />
  </Svg>
);

export const Logo = () => (
  <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
    <LogoMark height={30} />
    <Txt kind="heading">Redeemed</Txt>
  </View>
);
