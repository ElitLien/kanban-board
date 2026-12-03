import "./style.scss";

const COLORS = ["#aa3bff", "#0ea5e9", "#f59e0b", "#34d399", "#fb7185", "#6366f1"];

interface AvatarProps {
  name: string;

  size?: number;
}

function Avatar({ name, size = 24 }: AvatarProps) {
  const trimmed = name.trim();
  const initial = trimmed ? trimmed.charAt(0).toUpperCase() : "?";

  let hash = 0;
  for (let i = 0; i < trimmed.length; i++) {
    hash = (hash * 31 + trimmed.charCodeAt(i)) >>> 0;
  }
  const background = COLORS[hash % COLORS.length];

  return (
    <span
      className="avatar"
      style={{ width: size, height: size, background, fontSize: Math.round(size * 0.42) }}
      aria-hidden="true"
    >
      {initial}
    </span>
  );
}

export default Avatar;
