export function eventDetailHref(slug: string) {
  return `/events/${slug}`;
}

export function eventsListHref(archive = false) {
  return archive ? "/events/archive" : "/events";
}
