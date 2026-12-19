import { ArrowUpRight } from "lucide-react";

export function RepositoryLink() {
  return (
    <a
      href="https://github.com/subho004/atlas"
      rel="noopener noreferrer"
      target="_blank"
      aria-label="Atlas on GitHub (opens in a new tab)"
      className="tool gap-0.5 px-1.5 text-xs"
    >
      GitHub <ArrowUpRight size={14} className="text-sun" />
    </a>
  );
}
