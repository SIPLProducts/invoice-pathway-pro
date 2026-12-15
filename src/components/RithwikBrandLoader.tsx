import { createPortal } from "react-dom";
import logo from "@/assets/rithwik-loader-mark.asset.json";
import { cn } from "@/lib/utils";

export interface RithwikBrandLoaderProps {
  message?: string;
  size?: "sm" | "md" | "lg" | "fullscreen";
  className?: string;
}

export function RithwikBrandLoader({ message = "Loading…", size = "fullscreen", className }: RithwikBrandLoaderProps) {
  const loader = (
    <div className={cn("rithwik-loader", `rithwik-loader--${size}`, className)} role="status" aria-live="polite" aria-atomic="true">
      <div className="rithwik-loader__content">
        <div className="rithwik-loader__dial" aria-hidden="true">
          <svg className="rithwik-loader__orbit" viewBox="0 0 300 300" fill="none">
            <circle className="rithwik-loader__track" cx="150" cy="150" r="143" />
            <circle className="rithwik-loader__ticks" cx="150" cy="150" r="143" />
          </svg>
          <svg className="rithwik-loader__accent" viewBox="0 0 300 300" fill="none">
            <circle cx="150" cy="150" r="132" pathLength="100" />
          </svg>
          <div className="rithwik-loader__mark">
            <img src={logo.url} alt="" width="1200" height="165" />
            <span className="rithwik-loader__shimmer" style={{ maskImage: `url(${logo.url})`, WebkitMaskImage: `url(${logo.url})` }} />
          </div>
        </div>
        <span className="sr-only">RITHWIK. </span>
        <p className="rithwik-loader__tagline" aria-hidden="true">DESIGN <span>|</span> ENGINEERING <span>|</span> CONSTRUCTION <span>|</span> DEVELOPMENT</p>
        <div className="rithwik-loader__status">
          <span>{message}</span>
          <span className="rithwik-loader__dots" aria-hidden="true"><i /><i /><i /></span>
        </div>
      </div>
    </div>
  );
  return size === "fullscreen" && typeof document !== "undefined" ? createPortal(loader, document.body) : loader;
}