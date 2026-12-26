# The turbine operator gateway as a container image (ADR-0034). Build from the repository root:
#   docker build -f gateway/ScadaLab.TurbineGateway/Dockerfile -t scadalab/turbine-gateway:dev .
# Gateway__Host is the name clients reach it by (the service name in compose): it goes into the endpoint URL they receive.

# ---------- build ----------
FROM mcr.microsoft.com/dotnet/sdk:11.0 AS build
WORKDIR /src

# Restore first, from the project file only: a code change does not download packages again.
COPY global.json Directory.Build.props ./
COPY gateway/ScadaLab.TurbineGateway/ScadaLab.TurbineGateway.csproj gateway/ScadaLab.TurbineGateway/
RUN dotnet restore gateway/ScadaLab.TurbineGateway/ScadaLab.TurbineGateway.csproj

COPY gateway/ gateway/
RUN dotnet publish gateway/ScadaLab.TurbineGateway/ScadaLab.TurbineGateway.csproj -c Release --no-restore -o /app

# ---------- run ----------
FROM mcr.microsoft.com/dotnet/aspnet:11.0 AS final
WORKDIR /app
COPY --from=build /app ./

# OPC UA. The certificate is created on the first start in the home folder of the non-root user `app`.
EXPOSE 4840
USER $APP_UID

ENTRYPOINT ["dotnet", "ScadaLab.TurbineGateway.dll"]
