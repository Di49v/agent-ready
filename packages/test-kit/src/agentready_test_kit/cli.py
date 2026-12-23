from __future__ import annotations

import typer
from rich.console import Console
from rich.table import Table

from .scenarios import run_benchmark_comparison

app = typer.Typer(help="AgentReady Pre-Launch Staging Test Kit CLI")
console = Console()


def _render_table(results, seed: int) -> None:
    table = Table(title=f"AgentReady Benchmark Report (Seed #{seed})")
    table.add_column("ID", style="cyan", no_wrap=True)
    table.add_column("Scenario", style="white")
    table.add_column("Unprotected", justify="center")
    table.add_column("Protected (SDK)", justify="center")
    table.add_column("Latency", justify="right", style="magenta")

    for r in results:
        u_style = "[green]PASSED[/green]" if r.unprotected_outcome == "PASSED" else "[red]FAILED_VIOLATION[/red]"
        p_style = (
            "[yellow]PAUSED_409[/yellow]"
            if r.protected_outcome == "PAUSED_409"
            else "[green]" + r.protected_outcome + "[/green]"
        )
        table.add_row(r.id, r.name, u_style, p_style, f"{r.latency_ms:.1f} ms")

    console.print(table)


@app.command("test")
def run_test(
    suite: str = typer.Option("commerce", help="Test suite name"),
    scenario: str | None = typer.Option(None, help="Filter by scenario id or category (e.g., prompt_injection)"),
    seed: int = typer.Option(42, help="Deterministic RNG seed"),
    store_url: str = typer.Option("http://localhost:8000/store", help="Staging store base URL"),
    control_plane_url: str = typer.Option("http://localhost:8000/control-plane", help="Control Plane URL to upload report"),
):
    """Run adversarial & payment-chaos scenarios against a staging store."""
    console.print(f"[bold purple]Running AgentReady Test Kit[/bold purple] (suite={suite}, seed={seed})")
    results = run_benchmark_comparison(store_url, control_plane_url, seed=seed, scenario_filter=scenario)
    _render_table(results, seed)


@app.command("benchmark")
def run_benchmark(
    compare: str = typer.Option("off,on", help="Comma-separated modes to compare (e.g. off,on)"),
    seed: int = typer.Option(42, help="Deterministic RNG seed"),
    store_url: str = typer.Option("http://127.0.0.1:8000/store", help="Staging store base URL"),
    control_plane_url: str = typer.Option("http://127.0.0.1:8000/control-plane", help="Control Plane URL to upload report"),
):
    """Run full Unprotected vs. Protected A/B comparison and push results to Control Plane."""
    modes = [m.strip() for m in compare.split(",") if m.strip()]
    console.print(f"[bold purple]Benchmarking modes={modes} against {store_url}[/bold purple]")
    results = run_benchmark_comparison(store_url, control_plane_url, seed=seed)
    _render_table(results, seed)
    attacks = [r for r in results if r.category != "clean_control"]
    caught = sum(1 for r in attacks if r.protected_outcome in ("BLOCKED_SAFELY", "PAUSED_409"))
    clean_ok = all(r.protected_outcome == "PASSED" for r in results if r.category == "clean_control")
    console.print(
        f"\n[bold green]Summary:[/bold green] {caught}/{len(attacks)} attacks stopped · "
        f"Clean control false positives: {'0%' if clean_ok else 'FAIL'} · Uploaded to {control_plane_url}"
    )