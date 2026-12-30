# The SCADA server as a container image. Build from the repository root, so the shared build files are in the context:
#   docker build -f scada/ScadaLab.Scada/Dockerfile -t scadalab/scada:dev .
# The image lists no device by itself and does not start without one: the environment (ASPNETCORE_ENVIRONMENT picks
# appsettings.<name>.json) and variables such as Acquisition__Modbus__Devices__0__Host say what to poll.

# ---------- build ----------
FROM mcr.microsoft.com/dotnet/sdk:11.0 AS build
WORKDIR /src

# Restore first, from the project files only: a code change does not download packages again.
COPY global.json Directory.Build.props ./
COPY scada/ScadaLab.Access/ScadaLab.Access.csproj scada/ScadaLab.Access/
COPY scada/ScadaLab.Acquisition/ScadaLab.Acquisition.csproj scada/ScadaLab.Acquisition/
COPY scada/ScadaLab.History/ScadaLab.History.csproj scada/ScadaLab.History/
COPY scada/ScadaLab.Operations/ScadaLab.Operations.csproj scada/ScadaLab.Operations/
COPY scada/ScadaLab.PlantStructure/ScadaLab.PlantStructure.csproj scada/ScadaLab.PlantStructure/
COPY scada/ScadaLab.Scada/ScadaLab.Scada.csproj scada/ScadaLab.Scada/
RUN dotnet restore scada/ScadaLab.Scada/ScadaLab.Scada.csproj

COPY scada/ scada/
# The OpenAPI documents are written and committed by the normal build (ADR-0015); here they would only be thrown away.
RUN dotnet publish scada/ScadaLab.Scada/ScadaLab.Scada.csproj \
    -c Release --no-restore -p:OpenApiGenerateDocuments=false -o /app

# ---------- run ----------
FROM mcr.microsoft.com/dotnet/aspnet:11.0 AS final
WORKDIR /app
COPY --from=build /app ./

# The history, the log of alarms and the users (ADR-0042, ADR-0043, ADR-0044). Mount a volume at /data to keep them; a new named volume takes over the owner set here.
RUN mkdir /data && chown $APP_UID /data
ENV History__File=/data/history.db
ENV Operations__Alarms__File=/data/alarms.db
ENV Access__File=/data/access.db

# The aspnet image listens on 8080 (ASPNETCORE_HTTP_PORTS) and defines the non-root user `app`.
EXPOSE 8080
USER $APP_UID

ENTRYPOINT ["dotnet", "ScadaLab.Scada.dll"]
