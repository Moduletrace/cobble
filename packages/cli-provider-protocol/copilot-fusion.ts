// Cobble selects a single model ID. Copilot takes the router and tier separately.
export const copilotFusion = ["standard", "high", "max"].map(tier => ({
    slug: "fusion-" + tier,
    name: "Copilot Fusion " + tier[0]!.toUpperCase() + tier.slice(1),
    tier,
}));
