// Roughly where a visitor is, so Tree Swing can show their weather without asking them. Vercel
// works out a city-sized location from the connection and passes it along in headers. It is rounded
// to about ten kilometres, and nothing is stored.
//
// The page takes this to the weather service itself. Doing that here would be tidier, but the service
// counts requests by address, and a serverless function shares its address with strangers.
const coordinate = (value, limit) => {
  const n = typeof value === 'string' && value.trim() ? Number(value) : NaN;
  return Math.abs(n) <= limit ? Math.round(n * 10) / 10 : null;
};

export default function handler(req, res) {
  // it depends on who is asking, so only their own browser may keep it
  res.setHeader('Cache-Control', 'private, max-age=3600');
  const lat = coordinate(req.headers['x-vercel-ip-latitude'], 90), lon = coordinate(req.headers['x-vercel-ip-longitude'], 180);
  res.status(200).json({ near: lat === null || lon === null ? null : [lat, lon] });
}
