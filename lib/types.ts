export type HallFormat = "IMAX" | "3D" | "2D" | "VIP";
export type SeatTier = "Standard" | "VIP" | "Couple";
export type SeatStatus = "available" | "booked" | "aisle_gap";

export interface Seat {
  /** Seat number printed on the chair. `null` for aisle gaps. */
  number: number | null;
  status: SeatStatus;
  /** Lateral position of the seat centre in metres from the hall centreline (negative = left, facing the screen). */
  xOffset: number;
  /** How many seat widths this chair occupies (2 for couple sofas). Defaults to 1. */
  span?: number;
}

export interface Row {
  label: string;
  tier: SeatTier;
  priceKes: number;
  /** Overrides the hall's seat width for this row (wider VIP recliners). */
  seatWidthMeters?: number;
  seats: Seat[];
}

export interface HallDimensions {
  screenWidthMeters: number;
  screenHeightMeters: number;
  /** Arc of the screen in degrees. 0 = flat; IMAX screens are typically 15–30. */
  screenCurvature: number;
  screenBottomHeightMeters: number;
  distanceFirstRowMeters: number;
  rowSpacingMeters: number;
  seatWidthMeters: number;
  /** Stadium incline: how much each row is raised above the one in front. */
  rowRiseMeters: number;
}

export interface Hall {
  /** URL slug for this hall, e.g. `garden-city-imax`. */
  id: string;
  venueId: string;
  city: CitySlug;
  name: string;
  hallName: string;
  format: HallFormat;
  bookingUrl: string;
  address: string;
  dimensions: HallDimensions;
  rows: Row[];
}

export type CitySlug = "nairobi" | "mombasa" | "kisumu" | "eldoret";

export interface Movie {
  id: string;
  title: string;
  rating: string;
  runtimeMin: number;
  genres: string[];
  formats: HallFormat[];
  /** CSS gradient used behind/instead of the poster image. */
  poster: string;
  /** Poster image URL, if known. */
  posterUrl?: string;
  /** YouTube video id of the official trailer, played on the 3D screen. */
  trailerYoutubeId?: string;
  synopsis?: string;
  language?: string;
}

export interface Showtime {
  id: string;
  hallId: string;
  movieId: string;
  date: string; // YYYY-MM-DD
  /** HH:mm, Africa/Nairobi. Empty when the cinema lists the movie for the day but times are only in its booking widget. */
  time: string;
  format: HallFormat;
  /** Ticket price published by the cinema for this showing (standard seat). */
  priceKes?: number;
  /** Deep link to book this showing (or the movie at this cinema) on the cinema's own site. */
  bookingUrl?: string;
  screen?: string;
  /** Present on scraped showtimes whose movie is not in data/movies.json. */
  movieTitle?: string;
}

export interface SeatRef {
  row: string;
  number: number;
}
