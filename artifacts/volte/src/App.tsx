import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppProvider, useApp } from "@/lib/auth-theme-context";

// Pages
import Home from "@/pages/home";
import Login from "@/pages/login";
import ChatView from "@/pages/chat";
import StoryView from "@/pages/story";
import LiveView from "@/pages/live";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient();

// Protected Route Wrapper
function ProtectedRoute({ component: Component, ...rest }: any) {
  const { user } = useApp();
  const [location, setLocation] = useLocation();

  if (!user && location !== "/login") {
    setLocation("/login");
    return null;
  }

  return <Component {...rest} />;
}

function Router() {
  return (
    <Switch>
      <Route path="/login" component={Login} />
      <Route path="/">
        {(params) => <ProtectedRoute component={Home} {...params} />}
      </Route>
      <Route path="/chat/:id">
        {(params) => <ProtectedRoute component={ChatView} id={params.id} />}
      </Route>
      <Route path="/stories/:id">
        {(params) => <ProtectedRoute component={StoryView} id={params.id} />}
      </Route>
      <Route path="/live/:id">
        {(params) => <ProtectedRoute component={LiveView} id={params.id} />}
      </Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AppProvider>
          <div className="min-h-[100dvh] bg-black sm:bg-zinc-950 flex justify-center w-full">
            {/* Phone simulator container on desktop */}
            <div className="w-full sm:max-w-[400px] h-[100dvh] bg-background relative sm:border-x sm:border-border sm:shadow-2xl overflow-hidden">
              <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
                <Router />
              </WouterRouter>
              <Toaster />
            </div>
          </div>
        </AppProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
