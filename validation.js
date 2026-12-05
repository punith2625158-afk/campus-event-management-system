const statuses = new Set(['Approved', 'Rejected']);
const id = v => typeof v === 'string' && /^[a-f0-9]{24}$/i.test(v);
const text = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.trim().length <= max;
const password = v => typeof v === 'string' && v.length >= 10 && Buffer.byteLength(v, 'utf8') <= 72;
const registerId = v => typeof v === 'string' && /^[A-Za-z0-9_-]{3,40}$/.test(v);
function registrationInput(b) {
  if (!b || !registerId(b.registerId) || !text(b.name,100) || !password(b.password)) throw new Error('Invalid ID, name or password');
  return { registerId:b.registerId, name:b.name.trim(), password:b.password, role:'student' };
}
function eventInput(b) {
  if (!b || !text(b.title,150) || !text(b.category,60) || !text(b.venue,150) || !/^\d{4}-\d{2}-\d{2}$/.test(b.date || '') ||
      !Number.isInteger(b.seats) || b.seats<1 || b.seats>100000 ||
      (b.description !== undefined && (typeof b.description !== 'string' || b.description.length>2000))) throw new Error('Invalid event');
  const d=new Date(b.date+'T00:00:00Z');
  if (!Number.isFinite(+d) || d.toISOString().slice(0,10)!==b.date) throw new Error('Invalid date');
  return {title:b.title.trim(),category:b.category.trim(),date:b.date,venue:b.venue.trim(),seats:b.seats,description:b.description||''};
}
module.exports={id,text,password,registerId,registrationInput,eventInput,statuses};
