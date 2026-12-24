// Power Query M starter: create a text parameter called SiteUrl pointing at
// one approved shared-audience pilot site, not a tenant-wide endpoint.
// Verify connector column names in your tenant before a refresh or publication.
let
    Source = SharePoint.Tables(SiteUrl, [Implementation="2.0", ViewMode="All"]),
    ReadList = (name as text, columns as list) as table =>
        let
            Matching = Table.SelectRows(Source, each [Title] = name),
            Items = if Table.RowCount(Matching) <> 1 then error "Missing or ambiguous SPFxBB list: " & name else Matching{0}[Items],
            Required = Table.SelectColumns(Items, columns, MissingField.Error)
        in Required,
    Forums = Table.TransformColumnTypes(ReadList("BBForums", {"ID", "Title", "BBCategory"}), {{"ID", Int64.Type}}),
    Topics = Table.TransformColumnTypes(ReadList("BBTopics", {"ID", "BBParentId"}), {{"ID", Int64.Type},{"BBParentId",Int64.Type}}),
    Posts = Table.TransformColumnTypes(ReadList("BBPosts", {"ID", "BBParentId"}), {{"ID",Int64.Type},{"BBParentId",Int64.Type}}),
    // Restrict replies to topics that are visible to the refresh identity.
    Linked = Table.NestedJoin(Posts, {"BBParentId"}, Topics, {"ID"}, "Topic", JoinKind.Inner),
    TopicForum = Table.ExpandTableColumn(Linked,"Topic",{"BBParentId"},{"ForumID"}),
    TopicCounts = Table.Group(Topics,{"BBParentId"},{{"ObservedTopics", each Table.RowCount(_),Int64.Type}}),
    ReplyCounts = Table.Group(TopicForum,{"ForumID"},{{"ObservedReplies",each Table.RowCount(_),Int64.Type}}),
    WithTopics = Table.NestedJoin(Forums,{"ID"},TopicCounts,{"BBParentId"},"Topics",JoinKind.LeftOuter),
    WithReplies = Table.NestedJoin(Table.ExpandTableColumn(WithTopics,"Topics",{"ObservedTopics"}),{"ID"},ReplyCounts,{"ForumID"},"Replies",JoinKind.LeftOuter),
    Expanded = Table.ExpandTableColumn(WithReplies,"Replies",{"ObservedReplies"}),
    Result = Table.ReplaceValue(Expanded,null,0,Replacer.ReplaceValue,{"ObservedTopics","ObservedReplies"})
in
    Result
