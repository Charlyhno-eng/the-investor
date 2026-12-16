"""Portfolio analytics endpoints."""

from fastapi import APIRouter, Query, Request
from fastapi.responses import StreamingResponse

from investor.portfolio import psp5_downside
from investor.portfolio.account_history import AccountHistoryRequest, account_history
from investor.portfolio.live import LiveQuotesRequest, live_quotes
from investor.portfolio.performance import PerformanceRequest, portfolio_performance
from investor.portfolio.prediction import prediction_history
from investor.portfolio.regression import RegressionRequest, regression_deviations
from investor.portfolio.service import PortfolioRequest, portfolio
from investor.portfolio.sp500_simulation import (
    Sp500BatchRequest,
    Sp500SimulationRequest,
    sp500_simulation,
    stream_sp500_batch,
)
from investor.portfolio.validation import ValidationRequest, portfolio_validation
from investor.portfolio.volatility import asset_volatility, portfolio_volatility
from investor.responses import series_response

router = APIRouter(prefix="/api", tags=["portfolio"])


@router.post("/portfolio/sp500-simulation/batch")
async def simulate_sp500_batch(payload: Sp500BatchRequest, request: Request):
    return StreamingResponse(
        stream_sp500_batch(payload, request.is_disconnected),
        media_type="application/x-ndjson",
        headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"},
    )


@router.post("/portfolio/sp500-simulation")
def simulate_sp500(payload: Sp500SimulationRequest, request: Request):
    return series_response(sp500_simulation(payload), request)


@router.post("/portfolio/validation")
def validate_portfolio(payload: ValidationRequest, request: Request):
    return series_response(portfolio_validation(payload), request)


@router.post("/portfolio/live-quotes")
def get_live_quotes(request: LiveQuotesRequest):
    return live_quotes(request)


@router.post("/portfolio/account-history")
def get_account_history(payload: AccountHistoryRequest, request: Request):
    return series_response(account_history(payload), request)


@router.post("/portfolio/analytics")
def portfolio_analytics(request: PortfolioRequest):
    return portfolio(request)


@router.post("/portfolio/regression")
def portfolio_regression(request: RegressionRequest):
    return regression_deviations(request)


@router.get("/assets/{asset_id}/volatility")
def get_asset_volatility(asset_id: str, years: int = Query(default=3, ge=1, le=20)):
    return asset_volatility(asset_id, years)


@router.post("/portfolio/volatility")
def get_portfolio_volatility(payload: PortfolioRequest, request: Request):
    return series_response(portfolio_volatility(payload), request)


@router.post("/portfolio/performance")
def get_portfolio_performance(request: PerformanceRequest):
    return portfolio_performance(request)


@router.post("/portfolio/optimize")
def optimize_portfolio(request: PerformanceRequest):
    return portfolio_performance(request, optimize=True)


@router.post("/portfolio/prediction")
def get_portfolio_prediction(payload: PortfolioRequest, request: Request):
    return series_response(prediction_history(payload), request)


@router.get("/portfolio/psp5-downside")
def psp5_downside_history():
    return psp5_downside.history()
