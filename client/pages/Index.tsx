import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { BarChart3, Zap, TrendingUp, Brain, ArrowRight } from "lucide-react";

export default function Index() {
  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <nav className="px-6 py-4 flex items-center justify-between border-b border-border">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-6 h-6 text-primary" />
          <span className="font-bold text-lg text-foreground">PolyPilot</span>
        </div>
        <Link to="/login">
          <Button>Launch App</Button>
        </Link>
      </nav>

      {/* Hero Section */}
      <div className="max-w-5xl mx-auto px-6 py-20">
        <div className="text-center mb-16">
          <h1 className="text-5xl font-bold text-foreground mb-6 leading-tight">
            Prediction Market
            <br />
            <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
              Intelligence Platform
            </span>
          </h1>
          <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
            Analyze markets, explore strategies, and make data-driven decisions
            with AI-powered insights and real-time market analysis.
          </p>
          <Link to="/login">
            <Button size="lg" className="gap-2 text-base h-12">
              Start Analyzing <ArrowRight className="w-5 h-5" />
            </Button>
          </Link>
        </div>

        {/* Features Grid */}
        <div className="grid md:grid-cols-2 gap-6 mb-16">
          <div className="p-8 bg-card rounded-xl border border-border shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-secondary rounded-lg">
                <Brain className="w-6 h-6 text-foreground" />
              </div>
              <div className="text-left">
                <h3 className="font-semibold text-foreground mb-2">
                  AI-Powered Analysis
                </h3>
                <p className="text-sm text-muted-foreground">
                  Get intelligent insights on market trends, correlations, and
                  opportunities with multi-market analysis.
                </p>
              </div>
            </div>
          </div>

          <div className="p-8 bg-card rounded-xl border border-border shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-secondary rounded-lg">
                <TrendingUp className="w-6 h-6 text-foreground" />
              </div>
              <div className="text-left">
                <h3 className="font-semibold text-foreground mb-2">
                  Strategy Builder
                </h3>
                <p className="text-sm text-muted-foreground">
                  Create, test, and optimize trading strategies with visual
                  tools and scenario analysis.
                </p>
              </div>
            </div>
          </div>

          <div className="p-8 bg-card rounded-xl border border-border shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-secondary rounded-lg">
                <Zap className="w-6 h-6 text-foreground" />
              </div>
              <div className="text-left">
                <h3 className="font-semibold text-foreground mb-2">
                  Real-Time Data
                </h3>
                <p className="text-sm text-muted-foreground">
                  Access live market data, orderbooks, and news with advanced
                  filtering and correlation analysis.
                </p>
              </div>
            </div>
          </div>

          <div className="p-8 bg-card rounded-xl border border-border shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-secondary rounded-lg">
                <BarChart3 className="w-6 h-6 text-foreground" />
              </div>
              <div className="text-left">
                <h3 className="font-semibold text-foreground mb-2">
                  Market Visualization
                </h3>
                <p className="text-sm text-muted-foreground">
                  Explore market relationships and dependencies with interactive
                  graphs and network analysis.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* CTA */}
        <div className="text-center p-12 bg-gradient-to-r from-primary/5 to-accent/5 rounded-xl border border-border">
          <h2 className="text-3xl font-bold text-foreground mb-4">
            Ready to analyze markets smarter?
          </h2>
          <p className="text-muted-foreground mb-8 max-w-xl mx-auto">
            Get started with our AI-powered prediction market analysis platform.
          </p>
          <Link to="/login">
            <Button size="lg" className="gap-2">
              Launch Platform <ArrowRight className="w-5 h-5" />
            </Button>
          </Link>
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-border mt-20 py-12">
        <div className="max-w-5xl mx-auto px-6 text-center text-sm text-muted-foreground">
          <p>
            © 2024 PolyPilot. Powered by advanced AI and market intelligence.
          </p>
        </div>
      </footer>
    </div>
  );
}
