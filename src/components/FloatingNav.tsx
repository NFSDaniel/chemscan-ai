import { motion, LayoutGroup } from "framer-motion";
import {
  Home,
  GitCompareArrows,
  Lightbulb,
  Beaker,
} from "lucide-react";
import { NavLink } from "react-router-dom";
import { useSettings } from "@/contexts/SettingsContext";
import { Switch } from "@/components/ui/switch";

const navItems = [
  { id: "home", icon: Home, label: "Acasă", to: "/" },
  { id: "compare", icon: GitCompareArrows, label: "Compară", to: "/compare" },
  { id: "facts", icon: Lightbulb, label: "Știai că?", to: "/facts" },
];

const FloatingNav = () => {
  const { expertMode, toggleExpertMode } = useSettings();

  return (
    <>
      {/* Mobile: Expert Mode toggle moved to top header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-40 glass-strong backdrop-blur-xl pointer-events-none">
        <div className="max-w-lg mx-auto px-4 py-3 flex items-center justify-end">
          <div
            className={`flex items-center gap-4 bg-black/20 px-4 py-1.5 rounded-full border border-white/5 transition-all pointer-events-auto ${
              expertMode ? "ring-1 ring-blue-500/30 glow-cyan" : ""
            }`}
          >
            <div className="flex items-center gap-2">
              <Beaker
                className={`w-4 h-4 transition-colors ${
                  expertMode ? "text-[#3b82f6] drop-shadow-[0_0_12px_hsla(187,100%,45%,0.35)]" : "text-muted-foreground"
                }`}
              />
              <span className={`text-xs font-bold uppercase tracking-wider ${expertMode ? "text-[#3b82f6]" : "text-muted-foreground"}`}>
                Expert Mode
              </span>
            </div>
            <Switch checked={expertMode} onCheckedChange={toggleExpertMode} />
          </div>
        </div>
      </div>

      {/* Mobile: Bottom nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 glass-strong backdrop-blur-xl px-2 pt-3 pb-[max(0.6rem,env(safe-area-inset-bottom))] lg:hidden">
        <LayoutGroup id="footer-mobile">
          <div className="max-w-lg mx-auto flex justify-center gap-1 items-center">
            {navItems.map((item) => (
              <NavLink
                key={item.id}
                to={item.to}
                className="relative flex flex-col items-center justify-center gap-0.5 min-w-[56px] min-h-[56px] px-4 py-3 rounded-[12px] text-muted-foreground"
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.div
                        layoutId="activePillMobile"
                        className="absolute inset-0 rounded-[12px]"
                        style={{
                          background: expertMode ? "hsla(217, 91%, 60%, 0.12)" : "hsla(153, 40%, 10%, 1)",
                          boxShadow: expertMode ? "0 8px 30px hsla(187, 100%, 45%, 0.10)" : "0 8px 30px hsla(153, 100%, 50%, 0.06)",
                        }}
                        transition={{ type: "spring", stiffness: 500, damping: 30 }}
                      />
                    )}
                    <item.icon
                      className="w-6 h-6 relative z-10"
                      style={{
                        color: isActive
                          ? expertMode
                            ? "hsl(217, 91%, 60%)"
                            : "hsl(153, 100%, 50%)"
                          : undefined,
                      }}
                    />
                    <span
                      className="text-[11px] font-medium relative z-10"
                      style={{
                        color: isActive
                          ? expertMode
                            ? "hsl(217, 91%, 80%)"
                            : "hsl(153, 100%, 87%)"
                          : undefined,
                      }}
                    >
                      {item.label}
                    </span>
                  </>
                )}
              </NavLink>
            ))}
          </div>
            <div className="flex items-center justify-between px-6 pt-2 pb-1 border-t border-white/5 mt-2 max-w-lg mx-auto">
              <div className="flex items-center gap-2">
                <Beaker
                  className={`w-4 h-4 transition-colors ${expertMode ? "text-[#3b82f6] drop-shadow-[0_0_12px_hsla(187,100%,45%,0.35)]" : "text-muted-foreground"}`}
                />
                <span
                  className={`text-[11px] font-bold uppercase tracking-wider ${expertMode ? 'text-[#3b82f6]' : 'text-muted-foreground'
                    }`}
                >
                  Expert Mode
                </span>
              </div>
              {/* removed mobile switch from footer; it's now in the top header */}
              <div className="w-10" aria-hidden />
            </div>
          </LayoutGroup>
        </nav>

      {/* Desktop: Top nav */}
      <nav className="hidden lg:block fixed top-0 left-0 right-0 z-40 glass-strong backdrop-blur-xl pointer-events-none">
        <LayoutGroup id="footer-desktop">
          <div className="max-w-5xl mx-auto flex items-center justify-between px-6 py-3 pointer-events-auto">
            <span className="font-display font-bold text-lg text-foreground">
              Chem<span className="text-gradient">Scan</span>
            </span>
            <div className="flex items-center gap-1">
              {navItems.map((item) => (
                <NavLink
                  key={item.id}
                  to={item.to}
                  className="relative flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-lg text-muted-foreground"
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <motion.div
                          layoutId="activePillDesktop"
                          className="absolute inset-0 rounded-lg"
                          style={{
                            background: expertMode ? "hsla(217, 91%, 60%, 0.12)" : "hsla(153, 40%, 10%, 1)",
                          }}
                          transition={{ type: "spring", stiffness: 500, damping: 30 }}
                        />
                      )}
                      <item.icon
                        className="w-4 h-4 relative z-10"
                        style={{
                          color: isActive
                            ? expertMode
                              ? "hsl(217, 91%, 60%)"
                              : "hsl(153, 100%, 50%)"
                            : undefined,
                        }}
                      />
                      <span
                        className="text-sm font-medium relative z-10"
                        style={{
                          color: isActive
                            ? expertMode
                              ? "hsl(217, 91%, 80%)"
                              : "hsl(153, 100%, 87%)"
                            : undefined,
                        }}
                      >
                        {item.label}
                      </span>
                    </>
                  )}
                </NavLink>
              ))}
            </div>
              <div className="flex items-center gap-3">
                <div
                  className={`flex items-center gap-4 bg-black/20 px-4 py-1.5 rounded-full border border-white/5 transition-all ${expertMode ? 'ring-1 ring-blue-500/30 glow-cyan' : ''}`}
                >
                <div className="flex items-center gap-2">
                  <Beaker
                    className={`w-4 h-4 transition-colors ${expertMode ? "text-[#3b82f6] drop-shadow-[0_0_12px_hsla(187,100%,45%,0.35)]" : "text-muted-foreground"}`}
                  />
                  <span
                    className={`text-xs font-bold uppercase tracking-wider ${expertMode ? 'text-[#3b82f6]' : 'text-muted-foreground'}`}
                  >
                    Expert Mode
                  </span>
                </div>
                <Switch checked={expertMode} onCheckedChange={toggleExpertMode} />
              </div>

            </div>
          </div>
        </LayoutGroup>
      </nav>
    </>
  );
};

export default FloatingNav;
