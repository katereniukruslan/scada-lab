using ScadaLab.Acquisition.OpcUa;

namespace ScadaLab.Acquisition.Tests.OpcUa;

public class BrowsePathNamesTests
{
    [Fact]
    public void A_path_splits_into_its_browse_names()
    {
        var names = BrowsePathNames.Split("Turbines/WTG01/ActivePower");

        Assert.NotNull(names);
        Assert.Equal(["Turbines", "WTG01", "ActivePower"], names);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("Turbines//ActivePower")]
    [InlineData("Turbines/WTG01/")]
    [InlineData("/Turbines")]
    [InlineData("Turbines/ /ActivePower")]
    public void An_empty_name_makes_the_path_invalid(string? path)
    {
        Assert.Null(BrowsePathNames.Split(path));
    }
}
