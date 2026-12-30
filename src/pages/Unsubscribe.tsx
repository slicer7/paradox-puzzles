import { Link } from "react-router-dom";

const Unsubscribe = () => {
  return (
    <main className="min-h-screen bg-background text-foreground flex items-center justify-center px-4 py-24">
      <div className="max-w-md w-full text-center rounded-xl border border-border/60 bg-card p-8">
        <h1 className="font-display text-3xl font-bold mb-4">Unsubscribe</h1>

        <p className="font-body text-muted-foreground mb-6">
          To stop receiving emails from Paradox Puzzle Box, open any email we've
          sent you and click the Unsubscribe link at the bottom of that email.
        </p>

        <p className="font-body text-sm text-muted-foreground">
          Already unsubscribed? You can turn our emails back on from that same
          page.
        </p>

        <div className="mt-8">
          <Link to="/" className="font-body text-sm text-primary hover:underline">
            Return to Paradox Puzzle Box
          </Link>
        </div>
      </div>
    </main>
  );
};

export default Unsubscribe;
