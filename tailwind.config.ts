import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#F7F3EA",
        paperdeep: "#EEE7D9",
        surface: "#FFFEFA",
        ink: "#172018",
        ink2: "#3D463D",
        muted: "#6D7166",
        line: "#DED8CA",
        linestrong: "#C9C1B0",
        lime: "#DDF05A",
        limedeep: "#C8DE45",
        green: "#0B513D",
        greendeep: "#073A2C",
        greensoft: "#DCEFE3",
        coral: "#F06449",
        coraldeep: "#C6442D",
        coralsoft: "#FBE3DD",
      },
      fontFamily: {
        sans: ["var(--kova-type)"],
        display: ["var(--kova-type)"],
        mono: ["Cascadia Mono", "Consolas", "Liberation Mono", "monospace"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(23,32,24,.05), 0 20px 55px rgba(23,32,24,.08)",
        lift: "0 12px 30px rgba(23,32,24,.12)",
        slip: "0 18px 38px rgba(23,32,24,.14)",
        button: "0 1px 1px rgba(7,58,44,.18)",
      },
      maxWidth: { shell: "1240px", prose: "36rem" },
      borderRadius: { card: "16px", panel: "20px" },
    },
  },
  plugins: [],
};

export default config;
