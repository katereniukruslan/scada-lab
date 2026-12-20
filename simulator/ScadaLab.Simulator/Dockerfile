# One simulated turbine as a container image (ADR-0029: one turbine per process; ADR-0031: the field in Containerlab).
# Build from the repository root, so the shared build files are in the context:
#   docker build -f simulator/ScadaLab.Simulator/Dockerfile -t scadalab/simulator:dev .
# Per-turbine settings come from environment variables (Simulator__Turbine__Id, __Type, Simulator__Wind__Seed);
# one image serves every turbine of the farm.

# ---------- build ----------
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Restore first, from the project file and the shared build files only: this layer is reused
# until a dependency changes, so a code change does not download packages again.
COPY global.json Directory.Build.props ./
COPY simulator/ScadaLab.Simulator/ScadaLab.Simulator.csproj simulator/ScadaLab.Simulator/
RUN dotnet restore simulator/ScadaLab.Simulator/ScadaLab.Simulator.csproj

COPY simulator/ScadaLab.Simulator/ simulator/ScadaLab.Simulator/
RUN dotnet publish simulator/ScadaLab.Simulator/ScadaLab.Simulator.csproj \
    -c Release --no-restore -o /app

# ---------- run ----------
# The runtime image without the SDK. It keeps a shell, so `docker exec` works in the lab;
# a chiseled image (no shell, smaller) can come later, for production compose.
FROM mcr.microsoft.com/dotnet/runtime:10.0 AS final
WORKDIR /app
COPY --from=build /app ./

# The standard Modbus TCP port inside the container ([TCP 3.1.3]: port 502 is registered for Modbus); 5020 stays the local
# development port. The image runs as the non-root user `app` that the .NET images define.
ENV Simulator__Modbus__Port=502
EXPOSE 502
USER $APP_UID

ENTRYPOINT ["dotnet", "ScadaLab.Simulator.dll"]
