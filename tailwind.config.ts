import type { Config } from "tailwindcss";

export default {
  darkMode: ["class"],
  content: ["./pages/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      fontFamily: {
        display: ["Orbitron", "sans-serif"],
        body: ["Rajdhani", "sans-serif"],
      },
      fontSize: {
        'xs': ['0.8rem', { lineHeight: '1.2rem', fontWeight: '600' }],
        'sm': ['0.9rem', { lineHeight: '1.35rem', fontWeight: '600' }],
        'base': ['1rem', { lineHeight: '1.5rem', fontWeight: '600' }],
        'lg': ['1.15rem', { lineHeight: '1.7rem', fontWeight: '700' }],
        'xl': ['1.3rem', { lineHeight: '1.85rem', fontWeight: '700' }],
        '2xl': ['1.6rem', { lineHeight: '2.1rem', fontWeight: '700' }],
        '3xl': ['2rem', { lineHeight: '2.5rem', fontWeight: '800' }],
        '4xl': ['2.5rem', { lineHeight: '3rem', fontWeight: '800' }],
        '5xl': ['3.2rem', { lineHeight: '3.8rem', fontWeight: '900' }],
      },
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        // Social Media Brand Colors
        whatsapp: "hsl(var(--whatsapp))",
        facebook: "hsl(var(--facebook))",
        instagram: {
          DEFAULT: "hsl(var(--instagram-pink))",
          pink: "hsl(var(--instagram-pink))",
          orange: "hsl(var(--instagram-orange))",
        },
        telegram: "hsl(var(--telegram))",
        twitter: "hsl(var(--twitter))",
        youtube: "hsl(var(--youtube))",
        tiktok: "hsl(var(--tiktok))",
        linkedin: "hsl(var(--linkedin))",
        discord: "hsl(var(--discord))",
        viber: "hsl(var(--viber))",
        threads: "hsl(var(--threads))",
        pinterest: "hsl(var(--pinterest))",
        snapchat: "hsl(var(--snapchat))",
        reddit: "hsl(var(--reddit))",
        tumblr: "hsl(var(--tumblr))",
        quora: "hsl(var(--quora))",
        spotify: "hsl(var(--spotify))",
        twitch: "hsl(var(--twitch))",
        wechat: "hsl(var(--wechat))",
        messenger: "hsl(var(--messenger))",
        capcut: "hsl(var(--capcut))",
        // Admin colors
        admin: {
          DEFAULT: "hsl(var(--admin-primary))",
          primary: "hsl(var(--admin-primary))",
          secondary: "hsl(var(--admin-secondary))",
          accent: "hsl(var(--admin-accent))",
        },
        sidebar: {
          DEFAULT: "hsl(var(--sidebar-background))",
          foreground: "hsl(var(--sidebar-foreground))",
          primary: "hsl(var(--sidebar-primary))",
          "primary-foreground": "hsl(var(--sidebar-primary-foreground))",
          accent: "hsl(var(--sidebar-accent))",
          "accent-foreground": "hsl(var(--sidebar-accent-foreground))",
          border: "hsl(var(--sidebar-border))",
          ring: "hsl(var(--sidebar-ring))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        shimmer: "shimmer 2s infinite",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config;
