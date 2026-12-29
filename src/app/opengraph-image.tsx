import { ImageResponse } from "next/og";
import { OG_THEME } from "@/lib/seo/og-theme";

export const alt =
  "ResearchBridge | Academic research discovery and supervision platform for the Department of CSE at IUB";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

const ROLE_CARDS = [
  {
    badge: "Pre-flight check",
    badgeBg: OG_THEME.green50,
    badgeBorder: OG_THEME.green200,
    badgeFg: OG_THEME.green700,
    title: "Students",
    copy: "Verify CGPA, CSE courses, and skills upfront before applying or pitching.",
  },
  {
    badge: "Supervisor review",
    badgeBg: OG_THEME.indigo100,
    badgeBorder: OG_THEME.indigo200,
    badgeFg: OG_THEME.indigo700,
    title: "Faculty",
    copy: "Import PDF circulars, review candidates, and supervise in dedicated channels.",
  },
  {
    badge: "Department coordination",
    badgeBg: OG_THEME.amber50,
    badgeBorder: OG_THEME.amber200,
    badgeFg: OG_THEME.amber700,
    title: "CSE Office",
    copy: "Publish proxy calls for faculty and track 5+ day applicant follow-ups.",
  },
] as const;

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: OG_THEME.canvas,
          backgroundImage: `radial-gradient(ellipse 78% 58% at 50% -10%, ${OG_THEME.indigo200} 0%, transparent 72%)`,
          padding: "52px 58px",
          color: OG_THEME.inkPrimary,
          fontFamily: "sans-serif",
          borderTop: `8px solid ${OG_THEME.indigo700}`,
        }}
      >
        {/* Top bar: Brand lockup + verified domain badge */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div
              style={{
                width: "48px",
                height: "48px",
                borderRadius: "12px",
                backgroundColor: OG_THEME.indigo700,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke={OG_THEME.pureWhite}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M10 2v8l3-3 3 3V2" />
                <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20" />
              </svg>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <span
                style={{
                  fontSize: "30px",
                  fontWeight: 700,
                  letterSpacing: "-0.02em",
                  color: OG_THEME.inkPrimary,
                }}
              >
                ResearchBridge
              </span>
              <span
                style={{
                  fontSize: "16px",
                  fontWeight: 600,
                  color: OG_THEME.indigo700,
                  backgroundColor: OG_THEME.indigo100,
                  border: `1px solid ${OG_THEME.indigo200}`,
                  borderRadius: "9999px",
                  padding: "4px 14px",
                }}
              >
                IUB CSE
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              backgroundColor: OG_THEME.card,
              border: `1px solid ${OG_THEME.borderStrong}`,
              borderRadius: "9999px",
              padding: "8px 18px",
              fontSize: "16px",
              fontWeight: 600,
              color: OG_THEME.inkPrimary,
            }}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke={OG_THEME.indigo700}
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            <span>Verified @iub.edu.bd Portal</span>
          </div>
        </div>

        {/* Center hero headline & subheading */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "16px",
            maxWidth: "1020px",
          }}
        >
          <div
            style={{
              fontSize: "52px",
              fontWeight: 700,
              lineHeight: 1.12,
              letterSpacing: "-0.025em",
              color: OG_THEME.inkPrimary,
            }}
          >
            Research discovery and supervision, built for IUB CSE.
          </div>
          <div
            style={{
              fontSize: "23px",
              lineHeight: 1.4,
              color: OG_THEME.inkSecondary,
              maxWidth: "960px",
            }}
          >
            Connect students, faculty supervisors, and the CSE Office in one private institutional workspace.
          </div>
        </div>

        {/* Bottom 3-role architecture cards */}
        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div style={{ display: "flex", gap: "20px", width: "100%" }}>
            {ROLE_CARDS.map((card) => (
              <div
                key={card.title}
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                  backgroundColor: OG_THEME.card,
                  border: `1px solid ${OG_THEME.borderStrong}`,
                  borderRadius: "14px",
                  padding: "18px 20px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "8px",
                  }}
                >
                  <span
                    style={{
                      fontSize: "20px",
                      fontWeight: 700,
                      color: OG_THEME.inkPrimary,
                    }}
                  >
                    {card.title}
                  </span>
                  <span
                    style={{
                      fontSize: "13px",
                      fontWeight: 600,
                      color: card.badgeFg,
                      backgroundColor: card.badgeBg,
                      border: `1px solid ${card.badgeBorder}`,
                      borderRadius: "9999px",
                      padding: "3px 10px",
                    }}
                  >
                    {card.badge}
                  </span>
                </div>
                <span
                  style={{
                    fontSize: "15px",
                    lineHeight: 1.4,
                    color: OG_THEME.inkSecondary,
                  }}
                >
                  {card.copy}
                </span>
              </div>
            ))}
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              fontSize: "15px",
              fontWeight: 500,
              color: OG_THEME.inkMuted,
            }}
          >
            <span>
              Department of Computer Science &amp; Engineering · Independent University, Bangladesh
            </span>
            <span>Bashundhara R/A, Dhaka</span>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
