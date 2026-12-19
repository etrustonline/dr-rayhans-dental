// Bookings made on this phone or computer (booking number + mobile), newest first.
// The booking number is what lets a patient change, cancel or get reminders for a booking,
// so it is kept only on the device that booked, never looked up by mobile number alone.
const KEY = 'drd_my_bookings'

export function myBookings() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]')
    const last = JSON.parse(localStorage.getItem('drd_last_booking') || 'null')
    if (last?.code && !list.some((b) => b.code === last.code)) list.unshift(last)
    return list
  } catch { return [] }
}

export function rememberBooking(b) {
  try {
    const list = myBookings().filter((x) => x.code !== b.code)
    list.unshift({ code: b.code, phone: b.phone, name: b.name, date: b.date, time: b.time })
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 10)))
    localStorage.setItem('drd_last_booking', JSON.stringify(b))
  } catch { /* private mode */ }
}
