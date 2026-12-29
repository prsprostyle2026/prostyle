import { unstable_rethrow } from "next/navigation";

// Runs a server action. If the connection drops, or there's no answer in time, it gives back an error to
// show instead of breaking the page in the middle of the auction.
export async function safely<T>(action: () => Promise<T>, seconds = 15): Promise<T | { error: string }> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const late = new Promise<{ error: string }>((resolve) => {
      timer = setTimeout(() => resolve({ error: "No answer from the server yet. Check the connection and reload this page. Nothing already saved is lost." }), seconds * 1000);
    });
    return await Promise.race([action(), late]);
  } catch (err) {
    unstable_rethrow(err); // e.g. on the way to the sign-in page
    return { error: "That didn't go through. Check the connection, look at the current bid, then try again." };
  } finally {
    clearTimeout(timer);
  }
}
