import { BlockList, isIP } from "node:net";

/** Every range that is not simply a place on the internet, IPv4. */
const NOT_PUBLIC_4 = new BlockList();
for (const [from, bits] of [
  ["0.0.0.0", 8], // this network
  ["10.0.0.0", 8], // private
  ["100.64.0.0", 10], // a carrier's own
  ["127.0.0.0", 8], // this computer
  ["169.254.0.0", 16], // link-local, where clouds keep their secrets
  ["172.16.0.0", 12], // private
  ["192.0.0.0", 24], // protocol use
  ["192.0.2.0", 24], // examples
  ["192.88.99.0", 24], // old relays
  ["192.168.0.0", 16], // private
  ["198.18.0.0", 15], // benchmarks
  ["198.51.100.0", 24], // examples
  ["203.0.113.0", 24], // examples
  ["224.0.0.0", 4], // multicast
  ["240.0.0.0", 4], // reserved, and broadcast
] as const) {
  NOT_PUBLIC_4.addSubnet(from, bits, "ipv4");
}

/** IPv6 is the other way round: only this part is public at all. */
const PUBLIC_6 = new BlockList();
PUBLIC_6.addSubnet("2000::", 3, "ipv6");

/** Inside it, the ranges that lead back to an IPv4 address or to nowhere. */
const NOT_PUBLIC_6 = new BlockList();
for (const [from, bits] of [
  ["2001::", 23], // protocol use, Teredo among them
  ["2001:db8::", 32], // examples
  ["2002::", 16], // 6to4, which wraps an IPv4 address
  ["3fff::", 20], // examples
] as const) {
  NOT_PUBLIC_6.addSubnet(from, bits, "ipv6");
}

/**
 * True when an address is out on the internet. False for this computer, a
 * private network, a cloud's inner services, and anything that isn't an
 * address. An IPv4 address dressed as IPv6 is never public here.
 */
export function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return !NOT_PUBLIC_4.check(address, "ipv4");
  if (family === 6) {
    return (
      PUBLIC_6.check(address, "ipv6") && !NOT_PUBLIC_6.check(address, "ipv6")
    );
  }
  return false;
}
