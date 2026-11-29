const RFC1918_172_MIN = 16;
const RFC1918_172_MAX = 31;

function stripBracketsAndPort(hostOrHostname: string): string {
  const trimmed = hostOrHostname.trim().toLowerCase();
  if (!trimmed) return "";
  if (trimmed.startsWith("[")) {
    const end = trimmed.indexOf("]");
    return end === -1 ? "" : trimmed.slice(1, end);
  }
  const colonCount = (trimmed.match(/:/g) ?? []).length;
  if (colonCount === 1) {
    return trimmed.slice(0, trimmed.indexOf(":"));
  }
  return trimmed;
}

function parseIPv4(hostname: string): [number, number, number, number] | null {
  const parts = hostname.split(".");
  if (parts.length !== 4) return null;
  const nums: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    if (part.length > 1 && part.startsWith("0")) return null;
    const n = Number(part);
    if (n < 0 || n > 255) return null;
    nums.push(n);
  }
  return [nums[0], nums[1], nums[2], nums[3]];
}

export function isPrivateNetworkHost(hostOrHostname: string): boolean {
  const hostname = stripBracketsAndPort(hostOrHostname);
  if (!hostname) return false;
  if (hostname === "localhost" || hostname === "::1") return true;
  if (/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.local$/.test(hostname)) return true;

  const ipv4 = parseIPv4(hostname);
  if (!ipv4) return false;
  const [a, b] = ipv4;
  if (a === 127) return true;
  if (a === 10) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= RFC1918_172_MIN && b <= RFC1918_172_MAX) return true;
  return false;
}
