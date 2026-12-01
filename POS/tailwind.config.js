import frappeUIPreset from "frappe-ui/tailwind"

// Global text sizes: frappe-ui defaults x 1.2.
const fontSize = {
	"2xs": ["13.2px", { lineHeight: "1.15", letterSpacing: "0.01em", fontWeight: "420" }],
	xs: ["14.4px", { lineHeight: "1.15", letterSpacing: "0.02em", fontWeight: "420" }],
	sm: ["15.6px", { lineHeight: "1.15", letterSpacing: "0.02em", fontWeight: "420" }],
	base: ["16.8px", { lineHeight: "1.15", letterSpacing: "0.02em", fontWeight: "420" }],
	lg: ["19.2px", { lineHeight: "1.15", letterSpacing: "0.02em", fontWeight: "400" }],
	xl: ["21.6px", { lineHeight: "1.15", letterSpacing: "0.01em", fontWeight: "400" }],
	"2xl": ["24px", { lineHeight: "1.15", letterSpacing: "0.01em", fontWeight: "400" }],
	"3xl": ["28.8px", { lineHeight: "1.15", letterSpacing: "0.005em", fontWeight: "400" }],
	"p-2xs": ["13.2px", { lineHeight: "1.6", letterSpacing: "0.01em", fontWeight: "420" }],
	"p-xs": ["14.4px", { lineHeight: "1.6", letterSpacing: "0.02em", fontWeight: "420" }],
	"p-sm": ["15.6px", { lineHeight: "1.5", letterSpacing: "0.02em", fontWeight: "420" }],
	"p-base": ["16.8px", { lineHeight: "1.5", letterSpacing: "0.02em", fontWeight: "420" }],
	"p-lg": ["19.2px", { lineHeight: "1.5", letterSpacing: "0.02em", fontWeight: "400" }],
	"p-xl": ["21.6px", { lineHeight: "1.42", letterSpacing: "0.01em", fontWeight: "400" }],
	"p-2xl": ["24px", { lineHeight: "1.38", letterSpacing: "0.01em", fontWeight: "400" }],
	"p-3xl": ["28.8px", { lineHeight: "1.2", letterSpacing: "0.005em", fontWeight: "400" }],
}

export default {
	presets: [frappeUIPreset],
	content: [
		"./index.html",
		"./src/**/*.{vue,js,ts,jsx,tsx}",
		"./node_modules/frappe-ui/src/components/**/*.{vue,js,ts,jsx,tsx}",
	],
	theme: {
		fontSize,
		extend: {
			colors: {
				primary: {
					DEFAULT: "#005ca9",
					hover: "#004e8f",
					active: "#004075",
					disabled: "#b3cbe2",
				},
				secondary: {
					DEFAULT: "#8b9c2b",
					hover: "#768525",
					active: "#616d1e",
					disabled: "#d3d9ab",
				},
				danger: {
					DEFAULT: "#dc2626",
					hover: "#b91c1c",
					active: "#991b1b",
					disabled: "#f5b5b5",
				},
			},
		},
	},
	plugins: [],
}
