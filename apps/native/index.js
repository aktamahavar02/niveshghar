// App entry. Runs before anything else, so the log filter below is in place before any library loads.
import { LogBox } from "react-native";

// NativeWind (react-native-css-interop) touches the deprecated ImageBackground on startup. Not our code; dev-only noise.
LogBox.ignoreLogs(["ImageBackground is deprecated"]);

require("expo-router/entry");
